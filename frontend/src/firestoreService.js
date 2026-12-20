import { auth } from './firebase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Converts a File object to base64 data string.
 */
async function fileToBase64(file) {
  if (!file || !(file instanceof Blob)) return null;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Helper to fetch authorization header.
 */
async function getAuthHeader() {
  const currentUser = auth?.currentUser;
  if (currentUser) {
    try {
      const idToken = await currentUser.getIdToken();
      return { 'Authorization': `Bearer ${idToken}` };
    } catch (e) {
      console.error("Failed to acquire ID Token:", e);
    }
  }
  const firebaseIdToken = localStorage.getItem('firebaseIdToken');
  if (firebaseIdToken) {
    return { 'Authorization': `Bearer ${firebaseIdToken}` };
  }
  const rajcivicUserStr = localStorage.getItem('rajcivic_user');
  if (rajcivicUserStr) {
    try {
      const u = JSON.parse(rajcivicUserStr);
      const payload = btoa(JSON.stringify({ uid: u.uid || u.email, email: u.email, role: u.role, portal: u.portal }));
      const customToken = `db.${payload}.sig`;
      return { 'Authorization': `Bearer ${customToken}` };
    } catch (e) {
      // ignore
    }
  }
  return {};
}

/**
 * Log in a user via database backend.
 */
export async function loginUser(email, password, portal) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, portal }),
    credentials: 'include'
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Failed to log in");
  }
  const data = await response.json();
  if (data.token) {
    localStorage.setItem('firebaseIdToken', data.token);
  }
  return data.user;
}

/**
 * Register a citizen via database backend.
 */
export async function registerUser(name, email, password, mobile, role = 'Citizen', portal = 'citizen') {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, mobile, role, portal }),
    credentials: 'include'
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Failed to register citizen");
  }
  return await response.json();
}

/**
 * Verifies forgot password details against backend.
 */
export async function verifyForgotDetails(details) {
  const response = await fetch(`${API_BASE_URL}/auth/forgot-password-verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(details),
    credentials: 'include'
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Failed to verify details");
  }
  return await response.json();
}

/**
 * Resets user's password in database.
 */
export async function resetPassword(email, newPassword) {
  const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, newPassword }),
    credentials: 'include'
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Failed to reset password");
  }
  return await response.json();
}

/**
 * Uploads file by returning base64 source string (managed server-side now).
 */
export async function uploadFile(path, file) {
  if (!file) return null;
  return fileToBase64(file);
}

/**
 * Saves/Updates user profile in Firestore.
 */
export async function saveUserProfile(uid, userData, avatarFile = null) {
  try {
    const headers = await getAuthHeader();
    let photoURL = userData.photoURL || null;
    if (avatarFile) {
      photoURL = await fileToBase64(avatarFile);
    }
    
    const response = await fetch(`${API_BASE_URL}/auth/sync-user`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...userData,
        profilePhoto: photoURL
      })
    });
    
    if (!response.ok) {
      throw new Error("Failed to save user profile");
    }
    const data = await response.json();
    return data.photoURL || data.profilePhoto || photoURL;
  } catch (error) {
    console.error("Error saving user profile to API:", error);
    return null;
  }
}

export const updateUserProfile = saveUserProfile;

/**
 * Fetches user profile.
 */
export async function getUserProfile(uid) {
  try {
    const headers = await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/users/${uid}`, {
      headers
    });
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return null;
  }
}

/**
 * Lodges a complaint in API backend.
 * Returns the backend response including the generated complaintId.
 */
export async function createComplaint(complaintData, photoFile) {
  try {
    const headers = await getAuthHeader();
    let photoBase64 = null;
    if (photoFile && photoFile instanceof Blob) {
      photoBase64 = await fileToBase64(photoFile);
    } else if (complaintData.photo && typeof complaintData.photo === 'string' && complaintData.photo.startsWith('data:')) {
      photoBase64 = complaintData.photo;
    }
    
    const response = await fetch(`${API_BASE_URL}/complaints`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...complaintData,
        photo: photoBase64,
        beforePhotos: photoBase64
      })
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to create complaint");
    }
    const result = await response.json();
    clearQueryCache();
    return result;
  } catch (error) {
    console.error("Failed to lodge complaint via API:", error);
    throw error;
  }
}

/**
 * Retrieves the complaint draft from backend.
 */
export async function getComplaintDraft() {
  try {
    const headers = await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/complaints/draft`, {
      headers
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.draft;
  } catch (error) {
    console.error("Error fetching complaint draft:", error);
    return null;
  }
}

/**
 * Saves the complaint draft to backend.
 */
export async function saveComplaintDraft(draftData) {
  try {
    const headers = await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/complaints/draft`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(draftData)
    });
    if (!response.ok) throw new Error("Failed to save draft");
    return await response.json();
  } catch (error) {
    console.error("Error saving complaint draft:", error);
  }
}

/**
 * Deletes the complaint draft from backend.
 */
export async function deleteComplaintDraft() {
  try {
    const headers = await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/complaints/draft`, {
      method: 'DELETE',
      headers
    });
    if (!response.ok) throw new Error("Failed to delete draft");
    return await response.json();
  } catch (error) {
    console.error("Error deleting complaint draft:", error);
  }
}

/**
 * Retrieves a single complaint.
 */
export async function getComplaint(complaintId) {
  try {
    const headers = await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/complaints/${complaintId}`, {
      headers
    });
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("Error fetching complaint:", error);
    return null;
  }
}

// Query Cache for Firestore & REST API optimization
const queryCache = new Map();
const CACHE_TTL_MS = 15000;

function getCachedData(key) {
  const cached = queryCache.get(key);
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
    return cached.data;
  }
  return null;
}

function setCachedData(key, data) {
  queryCache.set(key, { timestamp: Date.now(), data });
}

export function clearQueryCache() {
  queryCache.clear();
}

const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

/**
 * Lightweight fire-and-forget health warm-up call for Render free-tier cold starts.
 */
export function warmUpBackend() {
  fetch(`${BACKEND_ORIGIN}/health`, { method: 'GET', mode: 'cors' }).catch(() => {});
}

/**
 * Fetches only the logged-in citizen's complaints from the backend.
 * Throws on network/HTTP errors so the UI can show an error state with retry.
 */
export async function getMyComplaints(skipCache = false) {
  const cacheKey = 'my_complaints';
  if (!skipCache) {
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
  }

  const headers = await getAuthHeader();
  const response = await fetch(`${API_BASE_URL}/complaints/my`, { headers });
  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to load your complaints (HTTP ${response.status})`);
  }
  const data = await response.json();
  setCachedData(cacheKey, data);
  return Array.isArray(data) ? data : [];
}

/**
 * Queries complaints dynamically.
 * Throws on network/HTTP errors so the UI never mistakes an error for an empty list.
 */
export async function getComplaints(filters = {}, skipCache = false) {
  const queryParams = new URLSearchParams();

  if (filters.citizenId) queryParams.append('citizenId', filters.citizenId);
  if (filters.category && filters.category !== 'all') queryParams.append('category', filters.category);
  if (filters.ward && filters.ward !== 'all') queryParams.append('ward', filters.ward);
  if (filters.status && filters.status !== 'all') queryParams.append('status', filters.status);
  if (filters.district && filters.district !== 'all') queryParams.append('district', filters.district);
  if (filters.department && filters.department !== 'all') queryParams.append('department', filters.department);

  const cacheKey = `complaints_${queryParams.toString()}`;
  if (!skipCache) {
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
  }

  const headers = await getAuthHeader();
  const response = await fetch(`${API_BASE_URL}/complaints?${queryParams.toString()}`, { headers });
  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to load complaints (HTTP ${response.status})`);
  }
  const data = await response.json();
  setCachedData(cacheKey, data);
  return Array.isArray(data) ? data : [];
}

/**
 * Updates a complaint's status and logs timeline event.
 */
export async function updateComplaintStatus(complaintId, status, remark, workerInfo = null, afterProofFile = null) {
  try {
    const headers = await getAuthHeader();
    let afterPhotosBase64 = null;
    if (afterProofFile) {
      afterPhotosBase64 = await fileToBase64(afterProofFile);
    }
    
    if (status === 'Assigned' && workerInfo) {
      const response = await fetch(`${API_BASE_URL}/complaints/${complaintId}/assign-worker`, {
        method: 'PUT',
        headers: {
          ...headers,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          workerName: workerInfo.name,
          workerPhone: workerInfo.phone || '',
          workerId: workerInfo.uid || ''
        })
      });
      if (!response.ok) throw new Error("Failed to assign worker");
      const resData = await response.json();
      clearQueryCache();
      return resData;
    } else {
      const response = await fetch(`${API_BASE_URL}/complaints/${complaintId}/status`, {
        method: 'PUT',
        headers: {
          ...headers,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status,
          remarks: remark,
          afterPhotos: afterPhotosBase64
        })
      });
      if (!response.ok) throw new Error("Failed to update status");
      const resData = await response.json();
      clearQueryCache();
      return resData;
    }
  } catch (error) {
    console.error("Failed to update complaint status:", error);
  }
}

/**
 * Submits citizen rating feedback.
 */
export async function submitFeedback(complaintId, rating, comment, citizenId) {
  try {
    const headers = await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/feedback`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        complaintId,
        rating,
        comment
      })
    });
    if (!response.ok) throw new Error("Failed to submit feedback");
    return await response.json();
  } catch (error) {
    console.error("Feedback submit error:", error);
  }
}

/**
 * Reopens a complaint.
 */
export async function reopenComplaint(complaintId, reason, description, photoFile) {
  try {
    const headers = await getAuthHeader();
    let photoBase64 = null;
    if (photoFile) {
      photoBase64 = await fileToBase64(photoFile);
    }
    
    const response = await fetch(`${API_BASE_URL}/complaints/${complaintId}/reopen`, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        reopenReason: reason,
        remarks: description,
        photo: photoBase64
      })
    });
    if (!response.ok) throw new Error("Failed to reopen complaint");
    return await response.json();
  } catch (error) {
    console.error("Reopen complaint failed:", error);
  }
}

/**
 * Fetches real dashboard counters and datasets from backend/Firestore (no mock fallbacks).
 */
export async function getDashboardStats() {
  const headers = await getAuthHeader();
  const [compResponse, statsResponse] = await Promise.all([
    fetch(`${API_BASE_URL}/complaints`, { headers }),
    fetch(`${API_BASE_URL}/dashboard/admin`, { headers })
  ]);

  if (!compResponse.ok) {
    const errBody = await compResponse.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to load complaints (HTTP ${compResponse.status})`);
  }
  const complaints = await compResponse.json();
  const stats = statsResponse.ok ? await statsResponse.json() : {};

  return {
    complaints: Array.isArray(complaints) ? complaints : [],
    totalUsers: stats.totalUsers ?? 0,
    totalWorkers: stats.totalWorkers ?? 0,
    totalOfficers: stats.totalOfficers ?? 0,
    totalDepartments: stats.totalDepartments ?? 0
  };
}

/**
 * Lodges an emergency complaint into Firestore `complaints` via POST /api/emergencies.
 * Throws on failure so the UI displays a real error with retry.
 */
export async function createEmergency(emergencyData, photoFile) {
  const headers = await getAuthHeader();
  let photoBase64 = null;
  if (photoFile) {
    photoBase64 = await fileToBase64(photoFile);
  }

  const response = await fetch(`${API_BASE_URL}/emergencies`, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      ...emergencyData,
      photo: photoBase64
    })
  });
  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to submit emergency complaint (HTTP ${response.status})`);
  }
  const result = await response.json();
  clearQueryCache();
  return result;
}

/**
 * Updates status of an emergency complaint.
 */
export async function updateEmergencyStatus(emergencyId, status, invalidReason = '', officerName = 'Municipal Officer') {
  try {
    const headers = await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/emergencies/${emergencyId}/status`, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        status,
        officerHandshake: status,
        invalidReason
      })
    });
    if (!response.ok) throw new Error("Failed to update emergency status");
    return await response.json();
  } catch (error) {
    console.error("Emergency update failed:", error);
  }
}

/**
 * Logs reports generation.
 */
export async function saveReport(reportData) {
  try {
    const headers = await getAuthHeader();
    await fetch(`${API_BASE_URL}/reports/summary?reportType=${reportData.reportType || 'excel_export'}`, {
      headers
    });
  } catch (e) {
    // Fail-safe
  }
}

/**
 * Dummy handler (seeding checks are executed directly at API startup).
 */
export async function seedFirestoreOnStartup() {
  console.log("Database initialized via Node/Express backend server check.");
  return Promise.resolve(true);
}
