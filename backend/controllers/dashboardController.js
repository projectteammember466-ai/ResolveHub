import { db } from '../config/firebaseAdmin.js';

/**
 * Compiles citizen grievance history summary and monthly trend.
 */
export const getCitizenDashboard = async (req, res) => {
  const uid = req.user.uid || req.user.email;
  try {
    const snap = await db.collection('complaints').where('citizenId', '==', uid).get();
    const list = [];
    snap.forEach(doc => list.push(doc.data()));
    
    const total = list.length;
    const resolved = list.filter(c => c.status === 'Resolved' || c.status === 'Closed').length;
    const pending = list.filter(c => c.status !== 'Resolved' && c.status !== 'Closed').length;
    const reopened = list.filter(c => c.status === 'Reopened').length;
    
    const feedbacks = list.filter(c => c.rating > 0);
    const avgRating = feedbacks.length > 0 ? (feedbacks.reduce((acc, c) => acc + c.rating, 0) / feedbacks.length).toFixed(1) : '5.0';
    
    const months = {};
    list.forEach(c => {
      const date = new Date(c.createdAt || c.timestamp || Date.now());
      const monthName = date.toLocaleString('default', { month: 'short' }) + ' ' + date.getFullYear();
      months[monthName] = (months[monthName] || 0) + 1;
    });
    
    res.status(200).json({
      total,
      resolved,
      pending,
      reopened,
      avgRating,
      monthlyTrend: months
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to compile citizen analytics" });
  }
};

/**
 * Compiles worker assignments and resolution details.
 */
export const getWorkerDashboard = async (req, res) => {
  const uid = req.user.uid || req.user.email;
  const name = req.user.name || 'Worker';
  try {
    const snap = await db.collection('complaints').get();
    const tasks = [];
    snap.forEach(doc => {
      const data = doc.data();
      if (data.assignedWorkerId === uid || (data.assignedWorker && data.assignedWorker.name === name)) {
        tasks.push(data);
      }
    });
    
    const total = tasks.length;
    const completed = tasks.filter(c => c.status === 'Resolved' || c.status === 'Closed').length;
    const pending = total - completed;
    
    let totalMs = 0;
    let timedCount = 0;
    tasks.forEach(c => {
      if (c.resolvedAt && c.createdAt) {
        const ms = new Date(c.resolvedAt) - new Date(c.createdAt);
        totalMs += ms;
        timedCount++;
      }
    });
    const avgHrs = timedCount > 0 ? (totalMs / (1000 * 60 * 60 * timedCount)).toFixed(1) + ' hrs' : 'N/A';
    
    const rated = tasks.filter(c => c.rating > 0);
    const avgRating = rated.length > 0 ? (rated.reduce((acc, c) => acc + c.rating, 0) / rated.length).toFixed(1) : '5.0';
    
    res.status(200).json({
      total,
      completed,
      pending,
      avgCompletionTime: avgHrs,
      citizenRating: avgRating
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to compile worker analytics" });
  }
};

/**
 * Compiles assigned department complaint volumes, SLA breaches, and emergencies.
 */
export const getOfficerDashboard = async (req, res) => {
  try {
    const [snap, userSnap] = await Promise.all([
      db.collection('complaints').get(),
      db.collection('users').get()
    ]);
    const list = [];
    snap.forEach(doc => list.push(doc.data()));

    const officerDept = (req.user.department || '').toLowerCase().replace(/\s*department\s*$/i, '').trim();
    const officerList = officerDept
      ? list.filter(c => (c.departmentName || c.department || '').toLowerCase().includes(officerDept))
      : (req.user.ulbName ? list.filter(c => (c.ulbName || c.ulb || '') === req.user.ulbName) : list);

    const total = officerList.length;
    const resolved = officerList.filter(c => c.status === 'Resolved' || c.status === 'Closed').length;
    const emergencyCases = officerList.filter(c => c.isEmergency).length;

    const now = new Date();
    const slaBreaches = officerList.filter(c => {
      if (c.status === 'Resolved' || c.status === 'Closed') return false;
      if (c.status === 'SLA_Delayed' || c.status === 'SLA Delayed') return true;
      return c.slaDeadline && new Date(c.slaDeadline) < now;
    }).length;

    let activeWorkersCount = 0;
    userSnap.forEach(doc => {
      const u = doc.data();
      if (u.role === 'Worker' && (u.status || 'Active') === 'Active') activeWorkersCount++;
    });

    const avgCompletionRate = total > 0 ? `${Math.round((resolved / total) * 100)}%` : '0%';

    res.status(200).json({
      total,
      resolved,
      slaBreaches,
      emergencyCases,
      workerPerformance: {
        activeWorkersCount,
        avgCompletionRate
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to compile officer analytics" });
  }
};

/**
 * Returns complete database users, tickets, and ward aggregates.
 */
export const getAdminDashboard = async (req, res) => {
  try {
    const [compSnap, userSnap, deptSnap] = await Promise.all([
      db.collection('complaints').get(),
      db.collection('users').get(),
      db.collection('departments').get()
    ]);
    const complaints = [];
    compSnap.forEach(doc => complaints.push(doc.data()));

    const users = [];
    userSnap.forEach(doc => users.push(doc.data()));

    const totalUsers = users.length;
    const totalWorkers = users.filter(u => u.role === 'Worker').length;
    const totalOfficers = users.filter(u => u.role === 'Department Officer' || u.role === 'Officer').length;

    const totalComplaints = complaints.length;
    const resolved = complaints.filter(c => c.status === 'Resolved' || c.status === 'Closed').length;
    const resolutionRate = totalComplaints > 0 ? ((resolved / totalComplaints) * 100).toFixed(1) + '%' : '0%';

    const wardAnalytics = {};
    const deptPerformance = {};
    const uniqueDepts = new Set();
    complaints.forEach(c => {
      const w = c.wardNumber || c.ward || 'Unspecified';
      wardAnalytics[w] = (wardAnalytics[w] || 0) + 1;
      const dept = c.departmentName || c.department || 'Unassigned';
      deptPerformance[dept] = (deptPerformance[dept] || 0) + 1;
      if (dept !== 'Unassigned') uniqueDepts.add(dept);
    });

    const totalDepartments = deptSnap.size > 0 ? deptSnap.size : uniqueDepts.size;

    res.status(200).json({
      totalUsers,
      totalComplaints,
      totalDepartments,
      totalWorkers,
      totalOfficers,
      resolutionRate,
      wardAnalytics,
      deptPerformance
    });
  } catch (error) {
    console.error("Admin dashboard stats failed:", error);
    res.status(500).json({ error: "Failed to compile admin analytics" });
  }
};
