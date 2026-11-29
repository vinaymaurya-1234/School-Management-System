import express from "express";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import { AcademicYear, SchoolClass, Section, StudentEnrollment } from "../models/Academic.js";
import Student from "../models/Student.js";
import User from "../models/User.js";
import Parent from "../models/Parent.js";
import { FeeStructure, FeeAccount, FeePayment } from "../models/Fees.js";

const router = express.Router();
router.use(requireAuth);

const financeRole = req => ["principal", "accountant"].includes(req.user?.role);
const financeOnly = (req, res, next) => financeRole(req) ? next() : res.status(403).json({ message: "Only Principal or Accountant can manage school fee records." });
const idIsValid = value => mongoose.isValidObjectId(value);
const safeAmount = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Math.round(Number(value) * 100) / 100 : 0;

async function visibleStudentIds(req) {
  if (financeRole(req)) return null;
  if (req.user.role === "student") return [String(req.user._id)];
  if (req.user.role === "parent") {
    const parent = await Parent.findOne({ user: req.user._id, school: req.user.school }).select("children").populate({ path: "children", select: "user" });
    return (parent?.children || []).map(child => String(child.user?._id || child.user)).filter(Boolean);
  }
  return [];
}

async function paymentTotals(accountIds, reservePending = false) {
  const match = reservePending
    ? { account: { $in: accountIds }, $or: [
        { status: "verified" },
        { status: "pending_verification" },
        { status: "pending_gateway", createdAt: { $gte: new Date(Date.now() - 30 * 60 * 1000) } },
      ] }
    : { account: { $in: accountIds }, status: "verified" };
  const rows = await FeePayment.aggregate([
    { $match: match },
    { $group: { _id: { account: "$account", instalmentId: "$instalmentId" }, paid: { $sum: "$amount" } } },
  ]);
  return new Map(rows.map(row => [`${row._id.account}:${row._id.instalmentId}`, row.paid]));
}

function accountView(account, totals) {
  const doc = account.toObject ? account.toObject() : account;
  const sourceInstalments = (doc.instalments || []).map(item => ({ ...item, amount: Number(item.amount || 0) }));
  const paidById = new Map(sourceInstalments.map(item => [String(item._id), totals.get(String(doc._id) + ":" + String(item._id)) || 0]));
  let adjustmentRemaining = Math.round((doc.adjustments || []).reduce((sum, item) => sum + Number(item.amount || 0), 0) * 100) / 100;
  // Apply adjustments to the instalment ledger too, so a concession cannot leave
  // the original full instalment amounts collectible. Positive charges go to the
  // final instalment; discounts reduce unpaid instalment balances from the end.
  if (adjustmentRemaining > 0 && sourceInstalments.length) {
    sourceInstalments[sourceInstalments.length - 1].amount += adjustmentRemaining;
  } else if (adjustmentRemaining < 0) {
    for (let index = sourceInstalments.length - 1; index >= 0 && adjustmentRemaining < 0; index -= 1) {
      const item = sourceInstalments[index];
      const paid = paidById.get(String(item._id)) || 0;
      const reducible = Math.max(0, item.amount - paid);
      const reduction = Math.min(reducible, Math.abs(adjustmentRemaining));
      item.amount = Math.round((item.amount - reduction) * 100) / 100;
      adjustmentRemaining = Math.round((adjustmentRemaining + reduction) * 100) / 100;
    }
  }
  const instalments = sourceInstalments.map(item => {
    const paid = paidById.get(String(item._id)) || 0;
    const balance = Math.max(0, Math.round((item.amount - paid) * 100) / 100);
    const status = balance <= 0 ? "paid" : paid > 0 ? "partial" : new Date(item.dueDate) < new Date() ? "overdue" : "pending";
    return { ...item, paid, balance, status };
  });
  const totalAmount = instalments.reduce((sum, item) => sum + item.amount, 0);
  const paidAmount = instalments.reduce((sum, item) => sum + item.paid, 0);
  return { ...doc, instalments, totalAmount, paidAmount, balance: Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100) };
}

router.get("/options", financeOnly, async (req, res, next) => {
  try {
    const [academicYears, classes] = await Promise.all([
      AcademicYear.find({ school: req.user.school }).sort({ startDate: -1 }).lean(),
      SchoolClass.find({ school: req.user.school }).sort({ order: 1, name: 1 }).populate("academicYear", "name isActive").lean(),
    ]);
    const sections = await Section.find({ school: req.user.school }).populate("class", "name academicYear").lean();
    res.json({ academicYears, classes, sections });
  } catch (error) { next(error); }
});

router.get("/students", financeOnly, async (req, res, next) => {
  try {
    const filter = { school: req.user.school, status: "active" };
    if (req.query.academicYear && idIsValid(req.query.academicYear)) filter.academicYear = req.query.academicYear;
    if (req.query.class && idIsValid(req.query.class)) filter.class = req.query.class;
    if (req.query.section && idIsValid(req.query.section)) filter.section = req.query.section;
    const enrollments = await StudentEnrollment.find(filter)
      .populate("student", "name email role")
      .populate("class", "name")
      .populate("section", "name")
      .lean();
    const profiles = await Student.find({ school: req.user.school, user: { $in: enrollments.map(row => row.student?._id).filter(Boolean) }, active: true }).select("user admissionNumber name").lean();
    const byUser = new Map(profiles.map(profile => [String(profile.user), profile]));
    res.json(enrollments.filter(row => row.student).map(row => ({
      studentId: String(row.student._id), name: row.student.name, email: row.student.email,
      classId: row.class?._id, className: row.class?.name || "—", sectionId: row.section?._id, sectionName: row.section?.name || "—",
      academicYearId: row.academicYear, admissionNumber: byUser.get(String(row.student._id))?.admissionNumber || "—",
    })));
  } catch (error) { next(error); }
});

router.get("/accounts/search", financeOnly, async (req, res, next) => {
  try {
    const query = String(req.query.q || "").trim();
    if (query.length < 2) return res.json({ accounts: [], minimumCharacters: 2 });
    const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(safeQuery, "i");
    const [users, profiles] = await Promise.all([
      User.find({ school: req.user.school, role: "student", active: true, $or: [{ name: regex }, { email: regex }] }).select("_id").limit(30).lean(),
      Student.find({ school: req.user.school, active: true, admissionNumber: regex }).select("user").limit(30).lean(),
    ]);
    const studentIds = [...new Set([...users.map(item => String(item._id)), ...profiles.map(item => String(item.user))])];
    if (!studentIds.length) return res.json({ accounts: [] });
    const accounts = await FeeAccount.find({ school: req.user.school, status: "active", student: { $in: studentIds } })
      .populate("student", "name email")
      .populate("class", "name")
      .populate("section", "name")
      .populate("academicYear", "name isActive")
      .populate("feeStructure", "name totalAmount")
      .sort({ createdAt: -1 }).limit(30).lean();
    const totals = await paymentTotals(accounts.map(item => item._id));
    const pendingRows = await FeePayment.aggregate([
      { $match: { school: req.user.school, account: { $in: accounts.map(item => item._id) }, status: "pending_verification" } },
      { $group: { _id: { account: "$account", instalmentId: "$instalmentId" }, reserved: { $sum: "$amount" } } },
    ]);
    const reserved = new Map(pendingRows.map(item => [`${item._id.account}:${item._id.instalmentId}`, item.reserved]));
    const result = accounts.map(account => {
      const view = accountView(account, totals);
      const instalments = view.instalments.map(item => ({
        ...item,
        reserved: reserved.get(`${account._id}:${item._id}`) || 0,
        availableToCollect: Math.max(0, Math.round((item.balance - (reserved.get(`${account._id}:${item._id}`) || 0)) * 100) / 100),
      }));
      const suggested = instalments.find(item => item.availableToCollect > 0);
      const profile = profiles.find(item => String(item.user) === String(account.student?._id));
      return { ...view, instalments, student: { ...account.student, admissionNumber: profile?.admissionNumber || "" }, suggestedInstalmentId: suggested?._id || "" };
    }).filter(item => item.instalments.some(instalment => instalment.availableToCollect > 0));
    res.json({ accounts: result });
  } catch (error) { next(error); }
});

router.get("/summary", async (req, res, next) => {
  try {
    const visibleIds = await visibleStudentIds(req);
    const filter = { school: req.user.school, status: "active" };
    if (visibleIds) filter.student = { $in: visibleIds };
    const accounts = await FeeAccount.find(filter).populate("student", "name email").populate("class", "name").populate("section", "name").populate("feeStructure", "name").sort({ createdAt: -1 });
    const totals = await paymentTotals(accounts.map(account => account._id));
    const rows = accounts.map(account => accountView(account, totals));
    const payments = await FeePayment.find({ school: req.user.school, ...(visibleIds ? { student: { $in: visibleIds } } : {}) })
      .populate("student", "name").populate("account", "feeStructure").sort({ createdAt: -1 }).limit(100).lean();
    const now = new Date();
    const summary = {
      feesAssigned: rows.reduce((sum, item) => sum + item.totalAmount, 0),
      collected: rows.reduce((sum, item) => sum + item.paidAmount, 0),
      outstanding: rows.reduce((sum, item) => sum + item.balance, 0),
      overdueAccounts: rows.filter(item => item.instalments.some(inst => inst.balance > 0 && new Date(inst.dueDate) < now)).length,
    };
    res.json({ summary, accounts: rows, payments: payments.map(item => ({ ...item, verified: item.status === "verified" })), available: true });
  } catch (error) { next(error); }
});

router.get("/structures", financeOnly, async (req, res, next) => {
  try {
    // Repair legacy class/year groups that have no active plan after earlier duplicate creation.
    const structures = await FeeStructure.find({ school: req.user.school }).populate("academicYear", "name").populate("class", "name").sort({ createdAt: -1, _id: -1 }).lean();
    const groups = new Map();
    for (const structure of structures) {
      const key = `${String(structure.academicYear?._id || structure.academicYear)}:${String(structure.class?._id || structure.class)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(structure);
    }
    for (const group of groups.values()) {
      if (!group.some(item => item.active !== false) && group.length) {
        const latest = group[0];
        await FeeStructure.updateOne({ _id: latest._id, school: req.user.school }, { $set: { active: true } });
        latest.active = true;
      }
    }
    res.json(structures);
  } catch (error) { next(error); }
});

router.put("/structures/:structureId", financeOnly, async (req, res, next) => {
  try {
    const { academicYear, class: classId, name, components, instalments } = req.body;
    if (!idIsValid(req.params.structureId) || !idIsValid(academicYear) || !idIsValid(classId) || !String(name || "").trim() || !Array.isArray(components) || !components.length || !Array.isArray(instalments) || !instalments.length) {
      return res.status(400).json({ message: "Academic year, class, name, fee components and at least one instalment are required." });
    }
    const [year, schoolClass, existing] = await Promise.all([
      AcademicYear.findOne({ _id: academicYear, school: req.user.school }),
      SchoolClass.findOne({ _id: classId, school: req.user.school, academicYear }),
      FeeStructure.findOne({ _id: req.params.structureId, school: req.user.school }),
    ]);
    if (!year || !schoolClass || !existing) return res.status(404).json({ message: "Choose a valid fee structure, academic year and class from this school." });
    if (String(existing.academicYear) !== String(academicYear) || String(existing.class) !== String(classId)) return res.status(400).json({ message: "Editing a fee structure cannot change its academic year or class." });
    if (components.some(item => !String(item.name || "").trim() || !Number.isFinite(Number(item.amount)) || Number(item.amount) < 0)) return res.status(400).json({ message: "Each fee component needs a name and a valid non-negative amount." });
    const cleanComponents = components.map(item => ({ name: String(item.name).trim(), amount: Math.round(Number(item.amount) * 100) / 100 }));
    const cleanInstalments = instalments.map(item => ({ name: String(item.name || "").trim(), amount: Number(item.amount), dueDate: new Date(item.dueDate) }));
    if (cleanInstalments.some(item => !item.name || !Number.isFinite(item.amount) || item.amount <= 0 || Number.isNaN(item.dueDate.getTime()))) return res.status(400).json({ message: "Each instalment needs a name, positive amount and due date." });
    const totalAmount = Math.round(cleanComponents.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
    const instalmentTotal = Math.round(cleanInstalments.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
    if (totalAmount <= 0 || Math.abs(totalAmount - instalmentTotal) > 0.01) return res.status(400).json({ message: "The instalment total must equal the total of all fee components." });
    existing.name = String(name).trim();
    existing.components = cleanComponents;
    existing.instalments = cleanInstalments;
    existing.totalAmount = totalAmount;
    await existing.save();
    // Existing student accounts keep their copied fee schedule; edits apply to future assignments.
    res.json(existing);
  } catch (error) { next(error); }
});

router.post("/structures", financeOnly, async (req, res, next) => {
  try {
    const { academicYear, class: classId, name, components, instalments } = req.body;
    if (!idIsValid(academicYear) || !idIsValid(classId) || !String(name || "").trim() || !Array.isArray(components) || !components.length || !Array.isArray(instalments) || !instalments.length) {
      return res.status(400).json({ message: "Academic year, class, name, fee components and at least one instalment are required." });
    }
    const [year, schoolClass] = await Promise.all([
      AcademicYear.findOne({ _id: academicYear, school: req.user.school }),
      SchoolClass.findOne({ _id: classId, school: req.user.school, academicYear }),
    ]);
    if (!year || !schoolClass) return res.status(400).json({ message: "Choose a valid academic year and class from this school." });
    const classPlanExists = await FeeStructure.exists({ school: req.user.school, academicYear, class: classId });
    if (classPlanExists) return res.status(409).json({ message: "A fee structure already exists for this class and academic year. Select it from Existing fee structures and edit it instead." });
    if (components.some(item => !String(item.name || "").trim() || !Number.isFinite(Number(item.amount)) || Number(item.amount) < 0)) {
      return res.status(400).json({ message: "Each fee component needs a name and a valid non-negative amount." });
    }
    const cleanComponents = components.map(item => ({ name: String(item.name).trim(), amount: Math.round(Number(item.amount) * 100) / 100 }));
    const cleanInstalments = instalments.map(item => ({ name: String(item.name || "").trim(), amount: Number(item.amount), dueDate: new Date(item.dueDate) }));
    if (cleanInstalments.some(item => !item.name || !Number.isFinite(item.amount) || item.amount <= 0 || Number.isNaN(item.dueDate.getTime()))) {
      return res.status(400).json({ message: "Each instalment needs a name, positive amount and due date." });
    }
    const totalAmount = Math.round(cleanComponents.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
    const instalmentTotal = Math.round(cleanInstalments.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
    if (Math.abs(totalAmount - instalmentTotal) > 0.01) return res.status(400).json({ message: "The instalment total must equal the total of all fee components." });
    const structure = await FeeStructure.create({ school: req.user.school, academicYear, class: classId, name: String(name).trim(), components: cleanComponents, instalments: cleanInstalments, totalAmount, createdBy: req.user._id });
    // Keep one active fee plan per class/year for automatic late-admission assignment.
    // Existing student accounts keep their copied instalments and are not modified.
    await FeeStructure.updateMany({ school: req.user.school, academicYear, class: classId, _id: { $ne: structure._id }, active: true }, { $set: { active: false } });
    const assignment = await assignClassAccounts(academicYear, classId, structure, req.user.school);
    res.status(201).json({ structure, assignment });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A fee structure with this name already exists for this class and academic year." });
    next(error);
  }
});

async function createAccountForEnrollment(enrollment, structure, schoolId) {
  // A student should have at most one fee account per school and academic year,
  // even if a finance user later creates a replacement structure.
  const existing = await FeeAccount.exists({ school: schoolId, academicYear: enrollment.academicYear, student: enrollment.student });
  if (existing) return null;
  try {
    return await FeeAccount.create({
      school: schoolId,
      academicYear: enrollment.academicYear,
      student: enrollment.student,
      class: enrollment.class,
      section: enrollment.section,
      feeStructure: structure._id,
      instalments: structure.instalments.map(item => ({ structureInstalmentId: item._id, name: item.name, amount: item.amount, dueDate: item.dueDate })),
    });
  } catch (error) {
    if (error.code === 11000) return null; // Concurrent/repeated assignment: do not duplicate.
    throw error;
  }
}

async function assignClassAccounts(academicYear, classId, structure, schoolId) {
  const enrollments = await StudentEnrollment.find({ school: schoolId, academicYear, class: classId, status: "active" }).lean();
  let assigned = 0;
  let alreadyAssigned = 0;
  for (let offset = 0; offset < enrollments.length; offset += 100) {
    const outcomes = await Promise.all(enrollments.slice(offset, offset + 100).map(enrollment => createAccountForEnrollment(enrollment, structure, schoolId)));
    assigned += outcomes.filter(Boolean).length;
    alreadyAssigned += outcomes.filter(value => !value).length;
  }
  return { totalEnrolled: enrollments.length, assigned, alreadyAssigned, sectionsIncluded: true };
}

router.post("/accounts/assign-class", financeOnly, async (req, res, next) => {
  try {
    const { academicYear, classId, feeStructureId } = req.body || {};
    if (![academicYear, classId, feeStructureId].every(idIsValid)) return res.status(400).json({ message: "Choose an academic year, class and fee structure." });
    const structure = await FeeStructure.findOne({ _id: feeStructureId, school: req.user.school, academicYear, class: classId, active: true });
    if (!structure) return res.status(400).json({ message: "Choose the active fee structure for this exact class and academic year." });
    const assignment = await assignClassAccounts(academicYear, classId, structure, req.user.school);
    res.json({ message: "Class fee assignment completed.", className: String(classId), ...assignment });
  } catch (error) { next(error); }
});

// Kept for API compatibility; new UI uses class-wide assignment.
router.post("/accounts/:accountId/adjustments", financeOnly, async (req, res, next) => {
  try {
    const { amount, label, reason } = req.body || {};
    const value = Number(amount);
    const cleanLabel = String(label || "").trim();
    const cleanReason = String(reason || "").trim();
    if (!idIsValid(req.params.accountId) || !Number.isFinite(value) || value === 0 || Math.abs(value) > 10000000 || !cleanLabel || !cleanReason) {
      return res.status(400).json({ message: "Choose a valid fee account and enter a non-zero adjustment amount, type and reason." });
    }
    const account = await FeeAccount.findOne({ _id: req.params.accountId, school: req.user.school, status: "active" });
    if (!account) return res.status(404).json({ message: "Student fee account not found." });
    const totals = await paymentTotals([account._id]);
    const current = accountView(account, totals);
    const nextTotal = Math.round((current.totalAmount + value) * 100) / 100;
    if (nextTotal < current.paidAmount || nextTotal <= 0) {
      return res.status(409).json({ message: "This adjustment cannot reduce the payable fee below the amount already verified or to zero." });
    }
    account.adjustments.push({ label: cleanLabel, amount: Math.round(value * 100) / 100, reason: cleanReason, createdBy: req.user._id, createdAt: new Date() });
    await account.save();
    const updatedTotals = await paymentTotals([account._id]);
    res.status(201).json({ account: accountView(account, updatedTotals) });
  } catch (error) { next(error); }
});

router.post("/accounts/assign", financeOnly, async (req, res, next) => {
  try {
    const { studentId, feeStructureId } = req.body;
    if (!idIsValid(studentId) || !idIsValid(feeStructureId)) return res.status(400).json({ message: "Choose a valid student and fee structure." });
    const structure = await FeeStructure.findOne({ _id: feeStructureId, school: req.user.school, active: true });
    if (!structure) return res.status(400).json({ message: "Choose an active fee structure from this school." });
    const enrollment = await StudentEnrollment.findOne({ school: req.user.school, student: studentId, academicYear: structure.academicYear, class: structure.class, status: "active" });
    if (!enrollment) return res.status(400).json({ message: "The student must be actively enrolled in this class and academic year." });
    const account = await createAccountForEnrollment(enrollment, structure, req.user.school);
    if (!account) return res.status(409).json({ message: "This fee structure is already assigned to the student for this academic year." });
    res.status(201).json(account);
  } catch (error) { next(error); }
});

router.post("/payments/offline", financeOnly, async (req, res, next) => {
  try {
    const { accountId, instalmentId, amount, offlineMethod, reference, notes } = req.body;
    const value = safeAmount(amount);
    const account = await FeeAccount.findOne({ _id: accountId, school: req.user.school, status: "active" });
    if (!account || !idIsValid(instalmentId) || !account.instalments.some(item => String(item._id) === String(instalmentId)) || !value) return res.status(400).json({ message: "Choose a valid fee account, instalment and positive payment amount." });
    if (!["cash", "upi", "bank_transfer", "cheque"].includes(offlineMethod)) return res.status(400).json({ message: "Choose a valid offline payment method." });
    const totals = await paymentTotals([account._id], true);
    const item = accountView(account, totals).instalments.find(inst => String(inst._id) === String(instalmentId));
    const paid = totals.get(`${account._id}:${item._id}`) || 0;
    if (value > item.amount - paid + 0.001) return res.status(400).json({ message: "Payment amount exceeds the remaining instalment balance." });
    const payment = await FeePayment.create({ school: req.user.school, account: account._id, student: account.student, instalmentId, amount: value, method: "offline", offlineMethod, reference: String(reference || "").trim(), notes: String(notes || "").trim(), status: "pending_verification", recordedBy: req.user._id });
    res.status(201).json(payment);
  } catch (error) { next(error); }
});

router.post("/payments/:paymentId/verify", financeOnly, async (req, res, next) => {
  try {
    const payment = await FeePayment.findOne({ _id: req.params.paymentId, school: req.user.school });
    if (!payment) return res.status(404).json({ message: "Payment record not found." });
    if (payment.status !== "pending_verification") return res.status(409).json({ message: "Only offline payments awaiting verification can be verified." });
    payment.status = "verified";
    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    payment.receiptNumber = `RCP-${Date.now().toString().slice(-8)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    await payment.save();
    res.json(payment);
  } catch (error) { next(error); }
});

router.post("/payments/:paymentId/reject", financeOnly, async (req, res, next) => {
  try {
    const payment = await FeePayment.findOne({ _id: req.params.paymentId, school: req.user.school });
    if (!payment) return res.status(404).json({ message: "Payment record not found." });
    if (payment.status !== "pending_verification") return res.status(409).json({ message: "Only unverified offline payments can be rejected." });
    payment.status = "rejected";
    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    payment.notes = [payment.notes, String(req.body.reason || "Rejected by finance team")].filter(Boolean).join(" · ");
    await payment.save();
    res.json(payment);
  } catch (error) { next(error); }
});

router.post("/payments/online/order", async (req, res, next) => {
  try {
    if (!["parent", "student"].includes(req.user.role)) return res.status(403).json({ message: "Online fee payment is available to Parent and Student accounts." });
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: "Online payments are not configured yet. Add Razorpay keys on the server to enable checkout." });
    const { accountId, instalmentId, amount } = req.body;
    const visibleIds = await visibleStudentIds(req);
    const account = await FeeAccount.findOne({ _id: accountId, school: req.user.school, student: { $in: visibleIds || [] }, status: "active" });
    if (!account) return res.status(404).json({ message: "Fee account not found for this login." });
    const instalment = accountView(account, totals).instalments.find(item => String(item._id) === String(instalmentId));
    const value = safeAmount(amount);
    if (!instalment || !value) return res.status(400).json({ message: "Choose an instalment and enter a positive amount." });
    const totals = await paymentTotals([account._id], true);
    const paid = totals.get(`${account._id}:${instalment._id}`) || 0;
    if (value > instalment.amount - paid + 0.001) return res.status(400).json({ message: "Payment amount exceeds the remaining instalment balance." });
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" }, body: JSON.stringify({ amount: Math.round(value * 100), currency: "INR", receipt: `fee-${String(account._id).slice(-10)}-${Date.now()}`, notes: { schoolId: String(req.user.school), accountId: String(account._id), instalmentId: String(instalment._id) } }) });
    const order = await response.json();
    if (!response.ok) return res.status(502).json({ message: order.error?.description || "Payment gateway could not create an order." });
    const payment = await FeePayment.create({ school: req.user.school, account: account._id, student: account.student, instalmentId, amount: value, method: "online", status: "pending_gateway", gatewayOrderId: order.id, recordedBy: req.user._id });
    res.status(201).json({ keyId: process.env.RAZORPAY_KEY_ID, order, paymentId: payment._id, amount: value, studentName: req.user.name });
  } catch (error) { next(error); }
});

router.post("/payments/online/verify", async (req, res, next) => {
  try {
    if (!["parent", "student"].includes(req.user.role)) return res.status(403).json({ message: "Only Parent or Student can complete their online payment." });
    const { paymentId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const visibleIds = await visibleStudentIds(req);
    const payment = await FeePayment.findOne({ _id: paymentId, school: req.user.school, student: { $in: visibleIds || [] }, method: "online" });
    if (!payment || payment.status !== "pending_gateway" || payment.gatewayOrderId !== razorpay_order_id) return res.status(400).json({ message: "Pending payment order could not be matched." });
    const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "").update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
    const provided = Buffer.from(String(razorpay_signature || ""));
    const expectedBuffer = Buffer.from(expected);
    if (provided.length !== expectedBuffer.length || !crypto.timingSafeEqual(provided, expectedBuffer)) return res.status(400).json({ message: "Payment signature verification failed." });
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: "Payment gateway verification is not configured on the server." });
    const gatewayAuth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const gatewayResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, { headers: { Authorization: `Basic ${gatewayAuth}` } });
    const gatewayPayment = await gatewayResponse.json();
    if (!gatewayResponse.ok || gatewayPayment.order_id !== razorpay_order_id || gatewayPayment.status !== "captured" || Number(gatewayPayment.amount) !== Math.round(payment.amount * 100)) {
      return res.status(409).json({ message: "The gateway has not confirmed a captured payment matching this fee instalment. Check payment status before retrying." });
    }
    payment.status = "verified";
    payment.gatewayPaymentId = razorpay_payment_id;
    payment.reference = razorpay_payment_id;
    payment.verifiedAt = new Date();
    payment.receiptNumber = `RCP-${Date.now().toString().slice(-8)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    await payment.save();
    res.json({ ok: true, payment, receiptNumber: payment.receiptNumber });
  } catch (error) { next(error); }
});

router.get("/payments/records", financeOnly, async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
    const filter = { school: req.user.school };
    const status = String(req.query.status || "verified");
    const allowedStatuses = ["pending_verification", "pending_gateway", "verified", "rejected", "reversed"];
    if (status !== "all") {
      if (!allowedStatuses.includes(status)) return res.status(400).json({ message: "Choose a valid payment status." });
      filter.status = status;
    }
    const method = String(req.query.method || "all");
    if (method === "online") filter.method = "online";
    else if (["cash", "upi", "bank_transfer", "cheque"].includes(method)) { filter.method = "offline"; filter.offlineMethod = method; }
    else if (method !== "all") return res.status(400).json({ message: "Choose a valid payment method." });

    if (req.query.classId && idIsValid(req.query.classId)) {
      const accountIds = await FeeAccount.find({ school: req.user.school, class: req.query.classId }).distinct("_id");
      filter.account = { $in: accountIds };
    }
    if (req.query.from || req.query.to) {
      const from = req.query.from ? new Date(req.query.from + "T00:00:00.000+05:30") : null;
      const to = req.query.to ? new Date(req.query.to + "T23:59:59.999+05:30") : null;
      if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) return res.status(400).json({ message: "Enter a valid date range." });
      const range = {};
      if (from) range.$gte = from;
      if (to) range.$lte = to;
      if (status === "verified") filter.verifiedAt = range;
      else if (status === "all") filter.$or = [{ verifiedAt: range }, { createdAt: range }];
      else filter.createdAt = range;
    }

    const search = String(req.query.q || "").trim();
    if (search) {
      const safe = search.replace(/[^a-zA-Z0-9 _-]/g, "");
      const regex = new RegExp(safe, "i");
      const [users, profiles] = await Promise.all([
        User.find({ school: req.user.school, role: "student", name: regex }).select("_id").limit(100).lean(),
        Student.find({ school: req.user.school, active: true, admissionNumber: regex }).select("user").limit(100).lean(),
      ]);
      const studentIds = [...new Set([...users.map(item => String(item._id)), ...profiles.map(item => String(item.user))])];
      const searchOr = [{ receiptNumber: regex }, { reference: regex }, { gatewayOrderId: regex }];
      if (studentIds.length) searchOr.push({ student: { $in: studentIds } });
      filter.$and = [...(filter.$and || []), { $or: searchOr }];
    }

    const [total, payments] = await Promise.all([
      FeePayment.countDocuments(filter),
      FeePayment.find(filter)
        .populate("student", "name email")
        .populate({ path: "account", select: "class section academicYear feeStructure", populate: [
          { path: "class", select: "name" },
          { path: "section", select: "name" },
          { path: "academicYear", select: "name" },
          { path: "feeStructure", select: "name" },
        ] })
        .sort({ verifiedAt: -1, createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    const profiles = await Student.find({ school: req.user.school, user: { $in: payments.map(item => item.student?._id).filter(Boolean) } })
      .select("user admissionNumber").lean();
    const admissionByUser = new Map(profiles.map(item => [String(item.user), item.admissionNumber || ""]));
    res.json({
      records: payments.map(item => ({
        ...item,
        admissionNumber: admissionByUser.get(String(item.student?._id)) || "",
        paymentDate: item.status === "verified" ? item.verifiedAt || item.createdAt : item.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
});

router.get("/payments/:paymentId/receipt", async (req, res, next) => {
  try {
    const visibleIds = await visibleStudentIds(req);
    const payment = await FeePayment.findOne({ _id: req.params.paymentId, school: req.user.school, ...(visibleIds ? { student: { $in: visibleIds } } : {}) }).populate("student", "name").populate("account", "academicYear");
    if (!payment) return res.status(404).json({ message: "Receipt record not found." });
    if (payment.status !== "verified" || !payment.receiptNumber) return res.status(409).json({ message: "A receipt is available only after payment verification." });
    res.json({ receiptNumber: payment.receiptNumber, student: payment.student?.name, amount: payment.amount, method: payment.method === "online" ? "Online" : payment.offlineMethod, reference: payment.reference, paidAt: payment.verifiedAt, status: payment.status });
  } catch (error) { next(error); }
});

export default router;
