import { db } from '../config/firebaseAdmin.js';
import { generateComplaintId } from '../utils/generateComplaintId.js';
import { calculateSla } from '../utils/slaCalculator.js';
import { mapCategoryToDepartment } from '../utils/departmentMapper.js';
import { createComplaintService, addTimelineEvent } from '../services/complaintService.js';
import { createNotificationService } from '../services/notificationService.js';
import { uploadBase64ToStorage } from '../services/uploadService.js';

const withTimeout = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms))
  ]);

const sortNewestFirst = (list) =>
  list.sort((a, b) => new Date(b.createdAt || b.timestamp || 0) - new Date(a.createdAt || a.timestamp || 0));

const matchesDepartment = (complaint, officerDept = '') => {
  if (!officerDept) return true;
  const target = officerDept.toLowerCase().replace(/\s*department\s*$/i, '').trim();
  const cDept = (complaint.departmentName || complaint.department || '').toLowerCase();
  return cDept.includes(target);
};

/**
 * Creates a new grievance ticket, writes Firestore first, then runs slow side effects asynchronously.
 */
export const createComplaint = async (req, res) => {
  try {
    const uid = req.user.uid || req.user.email;
    const {
      category, subCategory, title, description,
      district, ulbType, ulbName, wardNumber, areaColony, address,
      latitude, longitude, accuracy, locationSource, gps, landmark,
      photo, beforePhotos, voiceNote, documents, isEmergency, isTest, source
    } = req.body;

    const departmentName = mapCategoryToDepartment(category);
    const complaintId = generateComplaintId(district, ulbName, !!isEmergency);
    const priority = isEmergency ? (req.body.priority || 'Critical') : (req.body.priority || 'Normal');
    const { slaHours, slaDeadline } = calculateSla(priority, !!isEmergency);
    const now = new Date().toISOString();

    const complaintData = {
      complaintId,
      id: complaintId,
      userId: uid,
      citizenId: uid,
      citizenName: req.body.citizenName || req.user.name || 'Citizen',
      citizenEmail: req.body.citizenEmail || req.user.email || '',
      citizenPhone: req.body.citizenPhone || req.user.phone || '',

      category: category || 'Other',
      subCategory: subCategory || '',
      title: title || (isEmergency ? `Emergency: ${category || 'Civic Hazard'}` : 'Civic Issue'),
      description: description || '',

      district: district || '',
      ulbType: ulbType || '',
      ulbName: ulbName || '',
      wardNumber: wardNumber || '',
      areaColony: areaColony || '',
      address: address || landmark || '',
      landmark: landmark || '',
      gps: gps || '',

      latitude: latitude || null,
      longitude: longitude || null,
      accuracy: accuracy || null,
      locationSource: locationSource || 'CURRENT_LOCATION',

      departmentId: departmentName.replace(/\s+/g, '_'),
      departmentName,

      priority,
      slaHours,
      slaDeadline,
      status: 'Submitted',

      photo: '',
      beforePhotos: [],
      afterPhotos: [],
      voiceNote: voiceNote || '',
      documents: documents || [],

      isEmergency: !!isEmergency,
      ...(isTest ? { isTest: true } : {}),
      ...(source ? { source } : {}),
      createdAt: now,
      updatedAt: now
    };

    // Primary write FIRST so caller receives fast confirmation
    await db.collection('complaints').doc(complaintId).set(complaintData);
    res.status(201).json(complaintData);

    // Non-blocking secondary work (timeline, photo upload, notification)
    const imagePayload = photo || beforePhotos || null;
    const secondaryTasks = [
      withTimeout(
        addTimelineEvent(complaintId, {
          status: 'Submitted',
          title: isEmergency ? 'Emergency Grievance Lodged' : 'Grievance Lodged',
          description: isEmergency
            ? 'Emergency complaint registered via Emergency Grievance Gateway.'
            : 'Complaint successfully registered.',
          updatedBy: complaintData.citizenName,
          updatedByRole: req.user.role || 'Citizen',
          timestamp: now
        }),
        8000,
        'timeline'
      ),
      withTimeout(
        createNotificationService(
          uid,
          isEmergency ? 'Emergency Grievance Lodged' : 'Grievance Lodged',
          `Your complaint ticket ${complaintId} has been registered.`
        ),
        8000,
        'notification'
      )
    ];

    if (imagePayload) {
      secondaryTasks.push(
        withTimeout(
          uploadBase64ToStorage(imagePayload, `complaints/${complaintId}/before.jpg`),
          15000,
          'photo-upload'
        ).then(async (photoURL) => {
          if (photoURL) {
            await db.collection('complaints').doc(complaintId).update({
              photo: photoURL,
              beforePhotos: [photoURL],
              updatedAt: new Date().toISOString()
            });
          }
        })
      );
    }

    Promise.allSettled(secondaryTasks).then((results) => {
      results.forEach((r, idx) => {
        if (r.status === 'rejected') {
          console.error(`[complaint ${complaintId}] secondary task #${idx} failed:`, r.reason?.message || r.reason);
        }
      });
    });
  } catch (error) {
    console.error("Error creating complaint:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to lodge complaint" });
    }
  }
};

/**
 * Returns a list of complaints filtered by caller role visibility rules (sorted newest-first in memory).
 */
export const getComplaints = async (req, res) => {
  try {
    const uid = req.user.uid || req.user.email;
    const role = (req.user.role || 'Citizen').toUpperCase();

    const snap = await db.collection('complaints').get();
    const all = [];
    snap.forEach(doc => {
      all.push({ id: doc.id, ...doc.data() });
    });

    let result;
    if (role === 'SUPER ADMIN' || role === 'ADMIN' || role === 'SUPER_ADMIN') {
      result = all;
    } else if (role === 'DEPARTMENT OFFICER' || role === 'OFFICER') {
      const officerDept = req.user.department || '';
      if (officerDept) {
        result = all.filter(c => matchesDepartment(c, officerDept));
      } else if (req.user.ulbName) {
        result = all.filter(c => (c.ulbName || c.ulb || '') === req.user.ulbName);
      } else {
        result = all;
      }
    } else if (role === 'WORKER') {
      const workerDept = req.user.department || '';
      result = all.filter(c => {
        const assigned = c.assignedWorkerId === uid || (c.assignedWorker && c.assignedWorker.name === req.user.name);
        const inDept = workerDept ? matchesDepartment(c, workerDept) : false;
        return assigned || inDept;
      });
    } else {
      // Strictly scope citizens to their own complaints only
      result = all.filter(c => c.citizenId === uid || c.userId === uid);
    }

    res.status(200).json(sortNewestFirst(result));
  } catch (error) {
    console.error("Error fetching complaints:", error);
    res.status(500).json({ error: "Failed to load complaints" });
  }
};

/**
 * Returns only the complaints belonging to the logged-in citizen, sorted newest-first in memory.
 */
export const getMyComplaints = async (req, res) => {
  try {
    const uid = req.user.uid || req.user.email;
    const snap = await db.collection('complaints').get();

    const complaints = [];
    snap.forEach(doc => {
      const data = { id: doc.id, ...doc.data() };
      if (data.citizenId === uid || data.userId === uid) {
        complaints.push(data);
      }
    });
    res.status(200).json(sortNewestFirst(complaints));
  } catch (error) {
    console.error("Error fetching my complaints:", error);
    res.status(500).json({ error: "Failed to load your complaints" });
  }
};

/**
 * Retrieves details and timeline history for a specific complaint ID (enforces ownership for citizens).
 */
export const getComplaintById = async (req, res) => {
  const { complaintId } = req.params;
  try {
    const docSnap = await db.collection('complaints').doc(complaintId).get();
    if (!docSnap.exists) {
      return res.status(404).json({ error: "Complaint not found" });
    }

    const complaintData = docSnap.data();
    const uid = req.user.uid || req.user.email;
    const role = (req.user.role || 'Citizen').toUpperCase();
    const isStaff = ['SUPER ADMIN', 'ADMIN', 'SUPER_ADMIN', 'DEPARTMENT OFFICER', 'OFFICER', 'WORKER'].includes(role);
    if (!isStaff && complaintData.citizenId !== uid && complaintData.userId !== uid) {
      return res.status(403).json({ error: "Forbidden: You do not have access to this complaint" });
    }

    const timelineSnap = await db.collection('complaints').doc(complaintId).collection('timeline').get();
    const timeline = [];
    timelineSnap.forEach(t => {
      timeline.push(t.data());
    });

    timeline.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    complaintData.timeline = timeline;

    res.status(200).json(complaintData);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch complaint details" });
  }
};

/**
 * Updates status code (e.g. InProgress, Resolved, Closed) and registers timeline details.
 */
export const updateComplaintStatus = async (req, res) => {
  const { complaintId } = req.params;
  const { status, remarks, afterPhotos } = req.body;
  
  try {
    let afterURL = '';
    if (afterPhotos) {
      afterURL = await uploadBase64ToStorage(afterPhotos, `complaints/${complaintId}/after.jpg`);
    }
    
    const compRef = db.collection('complaints').doc(complaintId);
    const docSnap = await compRef.get();
    if (!docSnap.exists) {
      return res.status(404).json({ error: "Complaint not found" });
    }
    
    const currentData = docSnap.data();
    const updates = {
      status,
      remarks: remarks || currentData.remarks || '',
      updatedAt: new Date().toISOString()
    };
    
    if (afterURL) {
      updates.afterProof = afterURL;
      updates.afterPhotos = [afterURL];
    }
    
    if (status === 'Resolved') {
      updates.resolvedAt = new Date().toISOString();
    } else if (status === 'Closed') {
      updates.closedAt = new Date().toISOString();
    }
    
    await compRef.update(updates);
    
    await addTimelineEvent(complaintId, {
      status,
      title: `Status: ${status}`,
      description: remarks || `Complaint status updated to ${status}.`,
      updatedBy: req.user.name || 'Officer',
      updatedByRole: req.user.role,
      timestamp: new Date().toISOString()
    });
    
    await createNotificationService(
      currentData.citizenId, 
      `Shikayat: ${status}`, 
      `Aapki shikayat ${complaintId} ab ${status} state me hai.`
    );
    
    res.status(200).json({ message: "Status updated successfully", status });
  } catch (error) {
    res.status(500).json({ error: "Failed to update status" });
  }
};

/**
 * Assigns field executive/worker parameters.
 */
export const assignWorker = async (req, res) => {
  const { complaintId } = req.params;
  const { workerName, workerPhone, workerId } = req.body;
  
  try {
    const compRef = db.collection('complaints').doc(complaintId);
    const docSnap = await compRef.get();
    if (!docSnap.exists) {
      return res.status(404).json({ error: "Complaint not found" });
    }
    
    const currentData = docSnap.data();
    await compRef.update({
      status: 'Assigned',
      assignedWorker: {
        name: workerName,
        phone: workerPhone || ''
      },
      assignedWorkerId: workerId || '',
      updatedAt: new Date().toISOString()
    });
    
    await addTimelineEvent(complaintId, {
      status: 'Assigned',
      title: 'Worker Assigned',
      description: `Task assigned to field worker ${workerName}.`,
      updatedBy: req.user.name || 'Officer',
      updatedByRole: req.user.role,
      timestamp: new Date().toISOString()
    });
    
    await createNotificationService(
      currentData.citizenId,
      'Worker Assigned',
      `Shikayat ${complaintId} ke liye worker ${workerName} ko assign kiya gaya hai.`
    );
    
    res.status(200).json({ message: "Worker assigned successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to assign worker" });
  }
};

/**
 * Reopens resolved complaints based on citizen request.
 */
export const reopenComplaint = async (req, res) => {
  const { complaintId } = req.params;
  const { reopenReason, photo } = req.body;
  
  try {
    const compRef = db.collection('complaints').doc(complaintId);
    const docSnap = await compRef.get();
    if (!docSnap.exists) {
      return res.status(404).json({ error: "Complaint not found" });
    }
    
    let photoURL = '';
    if (photo) {
      photoURL = await uploadBase64ToStorage(photo, `complaints/${complaintId}/reopen.jpg`);
    }
    
    const updates = {
      status: 'Reopened',
      reopenReason: reopenReason || '',
      updatedAt: new Date().toISOString()
    };
    if (photoURL) {
      updates.photo = photoURL;
      updates.beforePhotos = [photoURL];
    }
    
    await compRef.update(updates);
    
    await addTimelineEvent(complaintId, {
      status: 'Reopened',
      title: 'Grievance Reopened',
      description: reopenReason || 'Citizen requested a rework on this resolved grievance.',
      updatedBy: req.user.name || 'Citizen',
      updatedByRole: req.user.role,
      timestamp: new Date().toISOString()
    });
    
    res.status(200).json({ message: "Grievance successfully reopened." });
  } catch (error) {
    res.status(500).json({ error: "Failed to reopen complaint" });
  }
};

/**
 * Deletes complaint document.
 */
export const deleteComplaint = async (req, res) => {
  const { complaintId } = req.params;
  try {
    await db.collection('complaints').doc(complaintId).delete();
    res.status(200).json({ message: "Complaint deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete complaint" });
  }
};

/**
 * Saves or updates a complaint draft for the logged-in user.
 */
export const saveComplaintDraft = async (req, res) => {
  try {
    const uid = req.user.uid || req.user.email;
    const draftData = req.body;
    
    // Optional: upload photo if present as base64
    let photoURL = draftData.photo || null;
    if (photoURL && typeof photoURL === 'string' && photoURL.startsWith('data:image')) {
      photoURL = await uploadBase64ToStorage(photoURL, `drafts/${uid}/photo.jpg`);
      draftData.photo = photoURL;
      draftData.photoPreview = photoURL;
    }
    
    draftData.updatedAt = new Date().toISOString();
    draftData.userId = uid;
    
    await db.collection('complaintDrafts').doc(uid).set(draftData, { merge: true });
    
    res.status(200).json({ message: "Draft saved successfully", draft: draftData });
  } catch (error) {
    console.error("Error saving complaint draft:", error);
    res.status(500).json({ error: "Failed to save draft" });
  }
};

/**
 * Retrieves the complaint draft for the logged-in user.
 */
export const getComplaintDraft = async (req, res) => {
  try {
    const uid = req.user.uid || req.user.email;
    const doc = await db.collection('complaintDrafts').doc(uid).get();
    
    if (!doc.exists) {
      return res.status(200).json({ draft: null });
    }
    
    res.status(200).json({ draft: doc.data() });
  } catch (error) {
    console.error("Error fetching complaint draft:", error);
    res.status(500).json({ error: "Failed to fetch draft" });
  }
};

/**
 * Deletes the complaint draft for the logged-in user.
 */
export const deleteComplaintDraft = async (req, res) => {
  try {
    const uid = req.user.uid || req.user.email;
    await db.collection('complaintDrafts').doc(uid).delete();
    res.status(200).json({ message: "Draft deleted successfully" });
  } catch (error) {
    console.error("Error deleting complaint draft:", error);
    res.status(500).json({ error: "Failed to delete draft" });
  }
};
