import { db, rtdb } from '../config/firebaseAdmin.js';
import { generateComplaintId } from '../utils/generateComplaintId.js';
import { mapCategoryToDepartment } from '../utils/departmentMapper.js';
import { calculateSla } from '../utils/slaCalculator.js';
import { addTimelineEvent } from '../services/complaintService.js';
import { createNotificationService } from '../services/notificationService.js';
import { uploadBase64ToStorage } from '../services/uploadService.js';

const withTimeout = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms))
  ]);

/**
 * Creates an emergency complaint directly in the `complaints` collection (with emergency/priority flags),
 * responds immediately after the primary Firestore write, and runs secondary tasks asynchronously.
 */
export const createEmergency = async (req, res) => {
  try {
    const uid = req.user.uid || req.user.email;
    const {
      category, subtype, gps, landmark, description, photo,
      district, ulbName, wardNumber, isTest, reporter
    } = req.body;

    const departmentName = mapCategoryToDepartment(category || subtype || '');
    const complaintId = generateComplaintId(district || 'JAI', ulbName || 'NNJ', true);
    const priority = req.body.priority || 'Critical';
    const { slaHours, slaDeadline } = calculateSla(priority, true);
    const now = new Date().toISOString();

    const complaintData = {
      complaintId,
      id: complaintId,
      emergencyId: complaintId,
      userId: uid,
      citizenId: uid,
      citizenName: reporter?.name || req.user.name || 'Citizen',
      citizenEmail: reporter?.email || req.user.email || '',
      citizenPhone: reporter?.phone || req.user.phone || '',

      category: category || 'Other',
      subCategory: subtype || '',
      title: subtype ? `Emergency: ${subtype}` : `Emergency: ${category || 'Civic Hazard'}`,
      description: description || '',

      district: district || '',
      ulbType: req.body.ulbType || '',
      ulbName: ulbName || '',
      wardNumber: wardNumber || '',
      address: landmark || '',
      landmark: landmark || '',
      gps: gps || '',

      departmentId: departmentName.replace(/\s+/g, '_'),
      departmentName,
      department: departmentName,

      priority,
      sla: `${slaHours} hours`,
      slaHours,
      slaDeadline,
      status: 'Submitted',
      officerHandshake: 'Submitted',
      invalidReason: '',
      trustScore: req.body.trustScore || 98,

      photo: '',
      beforeProof: '',
      beforePhotos: [],
      afterPhotos: [],

      isEmergency: true,
      source: 'emergency_gateway',
      ...(isTest ? { isTest: true } : {}),
      createdAt: now,
      updatedAt: now
    };

    // Primary Firestore write FIRST into `complaints` so it appears everywhere immediately
    await db.collection('complaints').doc(complaintId).set(complaintData);
    res.status(201).json(complaintData);

    // Non-blocking secondary work (timeline, notification, optional photo upload, optional RTDB sync)
    const tasks = [
      withTimeout(
        addTimelineEvent(complaintId, {
          status: 'Submitted',
          title: 'Emergency Alert Lodged',
          description: `Emergency grievance logged (${category || 'Hazard'}${subtype ? ' - ' + subtype : ''}).`,
          updatedBy: complaintData.citizenName,
          updatedByRole: req.user.role || 'Citizen',
          timestamp: now
        }),
        8000,
        'emergency-timeline'
      ),
      withTimeout(
        createNotificationService(
          uid,
          'Emergency Grievance Lodged',
          `Emergency ticket ${complaintId} has been routed to ${departmentName}.`
        ),
        8000,
        'emergency-notification'
      ),
      withTimeout(
        rtdb.ref(`emergencies/${complaintId}`).set({ ...complaintData }),
        5000,
        'emergency-rtdb'
      )
    ];

    if (photo) {
      tasks.push(
        withTimeout(
          uploadBase64ToStorage(photo, `complaints/${complaintId}/before.jpg`),
          15000,
          'emergency-photo'
        ).then(async (photoURL) => {
          if (photoURL) {
            await db.collection('complaints').doc(complaintId).update({
              photo: photoURL,
              beforeProof: photoURL,
              beforePhotos: [photoURL],
              updatedAt: new Date().toISOString()
            });
          }
        })
      );
    }

    Promise.allSettled(tasks).then((results) => {
      results.forEach((r, idx) => {
        if (r.status === 'rejected') {
          console.error(`[emergency ${complaintId}] secondary task #${idx} failed:`, r.reason?.message || r.reason);
        }
      });
    });
  } catch (error) {
    console.error("Error creating emergency:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to log emergency" });
    }
  }
};

/**
 * Lists emergency tickets from `complaints` (isEmergency == true) plus legacy `emergencies` docs.
 */
export const getEmergencies = async (req, res) => {
  try {
    const [compSnap, legacySnap] = await Promise.all([
      db.collection('complaints').get(),
      db.collection('emergencies').get()
    ]);
    const list = [];
    const seen = new Set();
    compSnap.forEach(doc => {
      const data = doc.data();
      if (data.isEmergency) {
        seen.add(doc.id);
        list.push({ id: doc.id, ...data });
      }
    });
    legacySnap.forEach(doc => {
      if (!seen.has(doc.id)) {
        list.push({ id: doc.id, ...doc.data() });
      }
    });
    list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    res.status(200).json(list);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch emergencies" });
  }
};

/**
 * Updates status of an emergency ticket (checks `complaints` first, then legacy `emergencies`).
 */
export const updateEmergencyStatus = async (req, res) => {
  const { id } = req.params;
  const { status, officerHandshake, invalidReason } = req.body;
  try {
    const updates = {
      status,
      officerHandshake: officerHandshake || status,
      invalidReason: invalidReason || '',
      updatedAt: new Date().toISOString()
    };

    const compRef = db.collection('complaints').doc(id);
    const compSnap = await compRef.get();
    if (compSnap.exists) {
      await compRef.update(updates);
    } else {
      await db.collection('emergencies').doc(id).update(updates);
    }

    withTimeout(rtdb.ref(`emergencies/${id}`).update(updates), 5000, 'rtdb-status').catch(() => {});

    res.status(200).json({ message: "Emergency status updated", id });
  } catch (error) {
    res.status(500).json({ error: "Failed to update emergency status" });
  }
};
