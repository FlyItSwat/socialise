import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  FeedbackType,
  FriendConnection,
  FriendGroup,
  FriendRequestRecord,
  MemoryEntry,
  PersonalityProfile,
  Plan,
  PublicUserProfile,
  UserAchievement,
  UserPreferences,
  UserProfile,
  XpLedgerEntry,
  Experience,
} from '../shared/types';
import { DEFAULT_PREFERENCES } from '../shared/sampleData';

export interface SavedExperienceRecord {
  id: string;
  experienceId: string;
  title: string;
  category: string;
  neighbourhood: string;
  city: string;
  budgetLabel: string;
  durationLabel: string;
  coverImage: string;
  verificationStatus: Experience['verificationStatus'];
}

function makeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._]+/g, '')
    .slice(0, 28);
}

export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<{ profile: UserProfile; preferences: UserPreferences }> {
  const userRef = doc(db, 'users', user.uid);
  const prefsRef = doc(db, 'users', user.uid, 'preferences', 'settings');
  try {
    const snap = await getDoc(userRef);
    const prefsSnap = await getDoc(prefsRef);
    if (snap.exists()) {
      const data = snap.data();
      const profile: UserProfile = {
        uid: data.uid,
        displayName: data.displayName || 'Explorer',
        username: data.username || `explorer_${user.uid.slice(0, 6)}`,
        bio: data.bio || '',
        photoUrl: data.photoUrl || '',
        email: data.email || user.email || '',
        whatsappNumber: data.whatsappNumber || '',
        onboardingCompleted: Boolean(data.onboardingCompleted),
        locationLabel: data.locationLabel || 'Indiranagar, Bengaluru',
        city: data.city || 'Bengaluru',
        neighbourhood: data.neighbourhood || 'Indiranagar',
        xpTotal: Number(data.xpTotal || 0),
        ...(data.personality ? { personality: data.personality as PersonalityProfile } : {}),
      };
      const preferences: UserPreferences = prefsSnap.exists()
        ? ({ ...DEFAULT_PREFERENCES, ...prefsSnap.data() } as UserPreferences)
        : DEFAULT_PREFERENCES;
      return { profile, preferences };
    }

    const baseName = makeSlug((user.displayName || user.email?.split('@')[0] || 'explorer').split(' ')[0]);
    const username = `${baseName || 'explorer'}_${user.uid.slice(0, 4).toLowerCase()}`.slice(0, 28);
    const displayName = (user.displayName || 'SOCIALISE Explorer').slice(0, 80);

    const newProfile = {
      uid: user.uid,
      displayName,
      username,
      bio: '',
      photoUrl: (user.photoURL || '').slice(0, 500),
      email: (user.email || '').slice(0, 254),
      onboardingCompleted: false,
      locationLabel: 'Indiranagar, Bengaluru',
      city: 'Bengaluru',
      neighbourhood: 'Indiranagar',
      xpTotal: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, newProfile);
    batch.set(doc(db, 'publicUsers', username), {
      uid: user.uid,
      username,
      displayName,
      photoUrl: (user.photoURL || '').slice(0, 500),
      city: 'Bengaluru',
      bio: '',
      createdAt: serverTimestamp(),
    });
    batch.set(prefsRef, {
      ...DEFAULT_PREFERENCES,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      profile: {
        uid: user.uid,
        displayName,
        username,
        bio: '',
        photoUrl: user.photoURL || '',
        email: user.email || '',
        onboardingCompleted: false,
        locationLabel: 'Indiranagar, Bengaluru',
        city: 'Bengaluru',
        neighbourhood: 'Indiranagar',
        xpTotal: 0,
      },
      preferences: DEFAULT_PREFERENCES,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function loadUserWorkspace(uid: string) {
  try {
    const [savedSnap, feedbackSnap, plansSnap, memoriesSnap, friendsSnap, groupsSnap, xpSnap, achSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'users', uid, 'saved'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'users', uid, 'feedback'), where('ownerId', '==', uid), limit(80))),
        getDocs(query(collection(db, 'users', uid, 'plans'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'users', uid, 'memories'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'users', uid, 'friends'), where('ownerId', '==', uid), limit(40))),
        getDocs(query(collection(db, 'users', uid, 'groups'), where('ownerId', '==', uid), limit(25))),
        getDocs(query(collection(db, 'users', uid, 'xpLedger'), where('ownerId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'users', uid, 'achievements'), where('ownerId', '==', uid), limit(30))),
      ]);

    const saved: SavedExperienceRecord[] = savedSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavedExperienceRecord, 'id'>),
    }));

    const feedback: Record<string, FeedbackType> = {};
    feedbackSnap.docs.forEach((d) => {
      const data = d.data();
      feedback[data.experienceId] = data.type as FeedbackType;
    });

    const plans: Plan[] = plansSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        experienceId: data.experienceId,
        title: data.title,
        coverImage: data.coverImage || 'hero',
        date: data.date,
        time: data.time,
        neighbourhood: data.neighbourhood || '',
        companyType: data.companyType,
        groupId: data.groupId,
        participants: Array.isArray(data.participants) ? data.participants : [],
        status: data.status,
        budgetEstimate: data.budgetEstimate || '',
        durationLabel: data.durationLabel || '',
        shareToken: data.shareToken,
        notes: data.notes || '',
        proofStatus: data.proofStatus || 'none',
        proofNote: data.proofNote || '',
      };
    });

    const memories: MemoryEntry[] = memoriesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        title: data.title,
        note: data.note || '',
        date: data.date,
        locationLabel: data.locationLabel,
        neighbourhood: data.neighbourhood || '',
        album: data.album || 'Highlights',
        privacy: data.privacy || 'private',
        planId: data.planId,
        experienceId: data.experienceId,
        imageRef: data.imageRef || 'hero',
      };
    });

    const friends: FriendConnection[] = friendsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        friendUsername: data.friendUsername,
        friendDisplayName: data.friendDisplayName,
        status: data.status,
      };
    });

    const groups: FriendGroup[] = groupsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name,
        description: data.description || '',
        memberUsernames: Array.isArray(data.memberUsernames) ? data.memberUsernames : [],
        sharedInterests: Array.isArray(data.sharedInterests) ? data.sharedInterests : [],
        budgetLimit: data.budgetLimit || '₹700–₹1,500',
        dietaryNotes: data.dietaryNotes || '',
        ...(data.personality ? { personality: data.personality as PersonalityProfile } : {}),
      };
    });

    const xpLedger: XpLedgerEntry[] = xpSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        eventKey: data.eventKey,
        reason: data.reason,
        xpDelta: Number(data.xpDelta || 0),
        proofStatus: data.proofStatus,
        planId: data.planId,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });

    const achievements: UserAchievement[] = achSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        description: data.description || '',
        unlockedAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });

    return { saved, feedback, plans, memories, friends, groups, xpLedger, achievements };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}`);
  }
}

function sanitizePersonalityForCloud(p: PersonalityProfile): PersonalityProfile {
  return {
    archetype: String(p.archetype || '').slice(0, 120),
    summary: String(p.summary || '').slice(0, 1200),
    energyStyle: String(p.energyStyle || '').slice(0, 600),
    socialDynamic: String(p.socialDynamic || '').slice(0, 600),
    foodCompass: String(p.foodCompass || '').slice(0, 600),
    adventureAppetite: String(p.adventureAppetite || '').slice(0, 600),
    spendingRhythm: String(p.spendingRhythm || '').slice(0, 600),
    idealOutingBlueprint: String(p.idealOutingBlueprint || '').slice(0, 800),
    traits: (Array.isArray(p.traits) ? p.traits : []).slice(0, 10).map((s) => String(s).slice(0, 80)),
    conversationStarters: (Array.isArray(p.conversationStarters) ? p.conversationStarters : [])
      .slice(0, 5)
      .map((s) => String(s).slice(0, 240)),
    signaturePlaces: (Array.isArray(p.signaturePlaces) ? p.signaturePlaces : [])
      .slice(0, 6)
      .map((s) => String(s).slice(0, 160)),
    avoidances: (Array.isArray(p.avoidances) ? p.avoidances : [])
      .slice(0, 5)
      .map((s) => String(s).slice(0, 160)),
    updatedAt: String(p.updatedAt || new Date().toISOString()).slice(0, 50),
  };
}

export async function saveProfileUpdates(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'bio'
      | 'city'
      | 'neighbourhood'
      | 'locationLabel'
      | 'onboardingCompleted'
      | 'whatsappNumber'
      | 'personality'
    >
  >,
  username?: string
) {
  try {
    const cleanUpdates: Record<string, unknown> = { ...updates, updatedAt: serverTimestamp() };
    if (updates.whatsappNumber !== undefined) {
      cleanUpdates.whatsappNumber = updates.whatsappNumber.slice(0, 32);
    }
    if (updates.personality) {
      cleanUpdates.personality = sanitizePersonalityForCloud(updates.personality);
    }
    await updateDoc(doc(db, 'users', uid), cleanUpdates);

    if (updates.whatsappNumber !== undefined) {
      await setDoc(doc(db, 'friendContacts', uid), {
        uid,
        whatsappNumber: updates.whatsappNumber.slice(0, 32),
        updatedAt: serverTimestamp(),
      });
    }

    if (username) {
      const publicUpdates: Record<string, unknown> = {};
      if (updates.displayName) publicUpdates.displayName = updates.displayName.slice(0, 80);
      if (updates.city !== undefined) publicUpdates.city = updates.city.slice(0, 80);
      if (updates.bio !== undefined) publicUpdates.bio = updates.bio.slice(0, 160);
      if (updates.personality) {
        publicUpdates.personality = sanitizePersonalityForCloud(updates.personality);
      }
      if (Object.keys(publicUpdates).length > 0) {
        await updateDoc(doc(db, 'publicUsers', username), publicUpdates).catch(() => {});
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function loadAcceptedFriendDetails(
  friends: Array<{ uid: string; username: string }>
): Promise<Record<string, { whatsappNumber?: string; personality?: PersonalityProfile }>> {
  const out: Record<string, { whatsappNumber?: string; personality?: PersonalityProfile }> = {};
  await Promise.all(
    friends.map(async (f) => {
      const [contactSnap, pubSnap] = await Promise.all([
        getDoc(doc(db, 'friendContacts', f.uid)).catch(() => null),
        getDoc(doc(db, 'publicUsers', f.username.toLowerCase())).catch(() => null),
      ]);
      out[f.uid] = {
        whatsappNumber: contactSnap?.exists()
          ? String(contactSnap.data()?.whatsappNumber || '')
          : '',
        personality: pubSnap?.exists()
          ? (pubSnap.data()?.personality as PersonalityProfile | undefined)
          : undefined,
      };
    })
  );
  return out;
}

export async function savePreferences(uid: string, prefs: UserPreferences) {
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'settings'), {
      ...prefs,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/preferences/settings`);
  }
}

export async function toggleSavedInCloud(uid: string, exp: Experience, save: boolean) {
  const safeId = exp.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const ref = doc(db, 'users', uid, 'saved', safeId);
  try {
    if (!save) {
      await deleteDoc(ref);
      return;
    }
    await setDoc(ref, {
      ownerId: uid,
      experienceId: exp.id.slice(0, 128),
      title: exp.title.slice(0, 140),
      category: exp.category.slice(0, 60),
      neighbourhood: exp.neighbourhood.slice(0, 80),
      city: exp.city.slice(0, 80),
      budgetLabel: exp.budgetLabel.slice(0, 60),
      durationLabel: exp.durationLabel.slice(0, 60),
      coverImage: exp.imageKey,
      verificationStatus: exp.verificationStatus,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, save ? OperationType.WRITE : OperationType.DELETE, `users/${uid}/saved/${safeId}`);
  }
}

export async function recordFeedbackInCloud(uid: string, experienceId: string, type: FeedbackType) {
  const safeId = experienceId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await setDoc(doc(db, 'users', uid, 'feedback', safeId), {
      ownerId: uid,
      experienceId: experienceId.slice(0, 128),
      type,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/feedback/${safeId}`);
  }
}

export async function createPlanInCloud(uid: string, plan: Plan) {
  const safeId = plan.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await setDoc(doc(db, 'users', uid, 'plans', safeId), {
      ownerId: uid,
      experienceId: plan.experienceId.slice(0, 128),
      title: plan.title.slice(0, 140),
      coverImage: plan.coverImage.slice(0, 500),
      date: plan.date.slice(0, 20),
      time: plan.time.slice(0, 20),
      neighbourhood: plan.neighbourhood.slice(0, 80),
      companyType: plan.companyType,
      ...(plan.groupId ? { groupId: plan.groupId.slice(0, 128) } : {}),
      participants: plan.participants.slice(0, 20),
      status: plan.status,
      budgetEstimate: plan.budgetEstimate.slice(0, 60),
      durationLabel: plan.durationLabel.slice(0, 60),
      shareToken: plan.shareToken.slice(0, 64),
      notes: plan.notes.slice(0, 500),
      proofStatus: plan.proofStatus,
      proofNote: (plan.proofNote || '').slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/plans/${safeId}`);
  }
}

export async function updatePlanInCloud(
  uid: string,
  planId: string,
  updates: Partial<Pick<Plan, 'date' | 'time' | 'status' | 'notes' | 'proofStatus' | 'proofNote' | 'companyType' | 'participants'>>
) {
  const safeId = planId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await updateDoc(doc(db, 'users', uid, 'plans', safeId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/plans/${safeId}`);
  }
}

export async function deletePlanInCloud(uid: string, planId: string) {
  const safeId = planId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await deleteDoc(doc(db, 'users', uid, 'plans', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/plans/${safeId}`);
  }
}

export async function createMemoryInCloud(uid: string, memory: MemoryEntry) {
  const safeId = memory.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await setDoc(doc(db, 'users', uid, 'memories', safeId), {
      ownerId: uid,
      title: memory.title.slice(0, 140),
      note: memory.note.slice(0, 1000),
      date: memory.date.slice(0, 20),
      locationLabel: memory.locationLabel.slice(0, 120),
      neighbourhood: memory.neighbourhood.slice(0, 80),
      album: memory.album.slice(0, 80),
      privacy: memory.privacy,
      ...(memory.planId ? { planId: memory.planId.slice(0, 128) } : {}),
      ...(memory.experienceId ? { experienceId: memory.experienceId.slice(0, 128) } : {}),
      imageRef: memory.imageRef.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/memories/${safeId}`);
  }
}

export async function updateMemoryPrivacyInCloud(uid: string, memoryId: string, privacy: MemoryEntry['privacy']) {
  const safeId = memoryId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await updateDoc(doc(db, 'users', uid, 'memories', safeId), {
      privacy,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/memories/${safeId}`);
  }
}

export async function deleteMemoryInCloud(uid: string, memoryId: string) {
  const safeId = memoryId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/memories/${safeId}`);
  }
}

export async function addFriendInCloud(uid: string, friend: FriendConnection) {
  const safeId = friend.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await setDoc(doc(db, 'users', uid, 'friends', safeId), {
      ownerId: uid,
      friendUsername: friend.friendUsername.slice(0, 32),
      friendDisplayName: friend.friendDisplayName.slice(0, 80),
      status: friend.status,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/friends/${safeId}`);
  }
}

export async function lookupPublicProfile(username: string): Promise<PublicUserProfile | null> {
  const cleaned = username.replace(/^@/, '').toLowerCase().trim();
  if (cleaned.length < 2 || cleaned.length > 32) return null;
  try {
    const snap = await getDoc(doc(db, 'publicUsers', cleaned));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      username: String(d.username),
      displayName: String(d.displayName || d.username),
      photoUrl: d.photoUrl ? String(d.photoUrl) : '',
      city: d.city ? String(d.city) : '',
      bio: d.bio ? String(d.bio) : '',
      ...(d.personality ? { personality: d.personality as PersonalityProfile } : {}),
    };
  } catch {
    return null;
  }
}

export function buildFriendRequestId(uidA: string, uidB: string): string {
  const [first, second] = [uidA, uidB].sort();
  return `fr_${first.slice(0, 28)}_${second.slice(0, 28)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function loadFriendRequestsInCloud(uid: string): Promise<FriendRequestRecord[]> {
  try {
    const [incomingSnap, sentSnap] = await Promise.all([
      getDocs(query(collection(db, 'friendRequests'), where('toUid', '==', uid), limit(50))),
      getDocs(query(collection(db, 'friendRequests'), where('fromUid', '==', uid), limit(50))),
    ]);
    const map = new Map<string, FriendRequestRecord>();
    for (const d of [...incomingSnap.docs, ...sentSnap.docs]) {
      const data = d.data();
      map.set(d.id, {
        id: d.id,
        fromUid: String(data.fromUid),
        fromUsername: String(data.fromUsername),
        fromDisplayName: String(data.fromDisplayName),
        fromPhotoUrl: data.fromPhotoUrl ? String(data.fromPhotoUrl) : '',
        fromCity: data.fromCity ? String(data.fromCity) : '',
        toUid: String(data.toUid),
        toUsername: String(data.toUsername),
        toDisplayName: String(data.toDisplayName),
        toPhotoUrl: data.toPhotoUrl ? String(data.toPhotoUrl) : '',
        toCity: data.toCity ? String(data.toCity) : '',
        status: data.status,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      });
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function sendFriendRequestInCloud(
  from: UserProfile,
  to: PublicUserProfile
): Promise<FriendRequestRecord> {
  const reqId = buildFriendRequestId(from.uid, to.uid);
  const payload = {
    fromUid: from.uid,
    fromUsername: from.username.slice(0, 32),
    fromDisplayName: from.displayName.slice(0, 80),
    fromPhotoUrl: (from.photoUrl || '').slice(0, 500),
    fromCity: (from.city || '').slice(0, 80),
    toUid: to.uid,
    toUsername: to.username.slice(0, 32),
    toDisplayName: to.displayName.slice(0, 80),
    toPhotoUrl: (to.photoUrl || '').slice(0, 500),
    toCity: (to.city || '').slice(0, 80),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'friendRequests', reqId), payload);
  return {
    id: reqId,
    fromUid: payload.fromUid,
    fromUsername: payload.fromUsername,
    fromDisplayName: payload.fromDisplayName,
    fromPhotoUrl: payload.fromPhotoUrl,
    fromCity: payload.fromCity,
    toUid: payload.toUid,
    toUsername: payload.toUsername,
    toDisplayName: payload.toDisplayName,
    toPhotoUrl: payload.toPhotoUrl,
    toCity: payload.toCity,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}

export async function respondToFriendRequestInCloud(
  requestId: string,
  status: 'accepted' | 'declined'
) {
  await updateDoc(doc(db, 'friendRequests', requestId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteFriendRequestInCloud(requestId: string) {
  await deleteDoc(doc(db, 'friendRequests', requestId));
}

export async function saveGroupInCloud(uid: string, group: FriendGroup) {
  const safeId = group.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  try {
    await setDoc(doc(db, 'users', uid, 'groups', safeId), {
      ownerId: uid,
      name: group.name.slice(0, 80),
      description: group.description.slice(0, 240),
      memberUsernames: group.memberUsernames.slice(0, 20),
      sharedInterests: group.sharedInterests.slice(0, 15),
      budgetLimit: group.budgetLimit.slice(0, 40),
      dietaryNotes: group.dietaryNotes.slice(0, 200),
      ...(group.personality ? { personality: sanitizePersonalityForCloud(group.personality) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/groups/${safeId}`);
  }
}

export async function awardXpAtomicInCloud(
  uid: string,
  entry: XpLedgerEntry,
  newXpTotal: number,
  newAchievements: UserAchievement[]
) {
  try {
    const batch = writeBatch(db);
    const ledgerId = entry.eventKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    batch.set(doc(db, 'users', uid, 'xpLedger', ledgerId), {
      ownerId: uid,
      eventKey: entry.eventKey.slice(0, 100),
      reason: entry.reason.slice(0, 160),
      xpDelta: Math.min(500, Math.max(1, Math.round(entry.xpDelta))),
      proofStatus: entry.proofStatus,
      ...(entry.planId ? { planId: entry.planId.slice(0, 128) } : {}),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      xpTotal: Math.min(100000, Math.max(0, Math.round(newXpTotal))),
      updatedAt: serverTimestamp(),
    });
    for (const ach of newAchievements) {
      batch.set(doc(db, 'users', uid, 'achievements', ach.id), {
        ownerId: uid,
        title: ach.title.slice(0, 80),
        description: ach.description.slice(0, 200),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/xpLedger`);
  }
}

export async function submitReportInCloud(
  uid: string,
  targetType: 'experience' | 'activity' | 'user',
  targetId: string,
  reason: string
) {
  const reportId = `rpt_${Date.now()}_${uid.slice(0, 6)}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reporterId: uid,
      targetType,
      targetId: targetId.slice(0, 128),
      reason: reason.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function deleteAccountDataInCloud(uid: string, username: string) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'preferences', 'settings')).catch(() => {});
    await deleteDoc(doc(db, 'friendContacts', uid)).catch(() => {});
    await deleteDoc(doc(db, 'publicUsers', username)).catch(() => {});
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
