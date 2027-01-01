/**
 * Layanan Ruang Kerja Pribadi & Kelompok (DEC-03, DEC-06).
 * - Dokumen pribadi TIDAK otomatis terlihat oleh kelompok.
 * - Berbagi dokumen ke kelompok membutuhkan persetujuan eksplisit (sharing_permissions).
 */

import {
  getAllRecords,
  getByIndex,
  getRecord,
  putRecord,
  deleteRecord,
  STORES,
} from './storage.js';
import { generateId, nowIso } from '../utils/id.js';

export const WORKSPACES = Object.freeze({
  PERSONAL: 'personal',
  GROUP: 'group',
});

export const ROLES = Object.freeze({
  OWNER: 'owner',
  EDITOR: 'editor',
  VIEWER: 'viewer',
});

export async function ensureDefaultGroup(ownerId = 'user_owner_local', ownerName = 'Pemilik Lokal') {
  const groups = await getAllRecords(STORES.GROUPS);
  const existing = groups.find((g) => g.id === 'group_hajir_marawis');
  if (existing) return existing;

  const group = {
    id: 'group_hajir_marawis',
    name: 'Hajir Marawis Bondowoso',
    description: 'Ruang kerja kelompok kecil lokal untuk kolaborasi qasidah dan manuskrip.',
    ownerId,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  await putRecord(STORES.GROUPS, group);

  await putRecord(STORES.GROUP_MEMBERS, {
    id: 'member_owner_default',
    groupId: group.id,
    userId: ownerId,
    displayName: ownerName,
    role: ROLES.OWNER,
    addedAt: nowIso(),
  });

  return group;
}

export async function listGroups() {
  return getAllRecords(STORES.GROUPS);
}

export async function createGroup({ name, description = '', ownerId = 'user_owner_local', ownerName = 'Pemilik Lokal' }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Nama kelompok wajib diisi.');

  const group = {
    id: generateId('group'),
    name: cleanName,
    description: String(description || '').trim(),
    ownerId,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  await putRecord(STORES.GROUPS, group);

  await putRecord(STORES.GROUP_MEMBERS, {
    id: generateId('member'),
    groupId: group.id,
    userId: ownerId,
    displayName: ownerName,
    role: ROLES.OWNER,
    addedAt: nowIso(),
  });

  return group;
}

export async function listGroupMembers(groupId) {
  return getByIndex(STORES.GROUP_MEMBERS, 'groupId', groupId);
}

export async function addGroupMember({ groupId, displayName, role = ROLES.VIEWER }) {
  const cleanName = String(displayName || '').trim();
  if (!groupId || !cleanName) throw new Error('Kelompok dan nama anggota wajib diisi.');
  const validRole = Object.values(ROLES).includes(role) ? role : ROLES.VIEWER;

  const member = {
    id: generateId('member'),
    groupId,
    userId: generateId('user'),
    displayName: cleanName,
    role: validRole,
    addedAt: nowIso(),
  };
  await putRecord(STORES.GROUP_MEMBERS, member);
  return member;
}

export async function removeGroupMember(memberId) {
  const member = await getRecord(STORES.GROUP_MEMBERS, memberId);
  if (!member) return false;
  if (member.role === ROLES.OWNER) {
    throw new Error('Pemilik kelompok tidak dapat dihapus.');
  }
  await deleteRecord(STORES.GROUP_MEMBERS, memberId);
  return true;
}

export async function listSharingPermissions(documentId) {
  if (documentId) {
    return getByIndex(STORES.SHARING_PERMISSIONS, 'documentId', documentId);
  }
  return getAllRecords(STORES.SHARING_PERMISSIONS);
}

/**
 * Berbagi dokumen secara eksplisit (DEC-06).
 * Membutuhkan consent: true dari pemilik dokumen.
 */
export async function grantSharingPermission({
  documentId,
  groupId,
  access = ROLES.VIEWER,
  grantedBy = 'user_owner_local',
  consent = false,
}) {
  if (!consent) {
    throw new Error('Persetujuan eksplisit pemilik wajib diberikan sebelum membagikan dokumen.');
  }
  const existing = await getByIndex(STORES.SHARING_PERMISSIONS, 'documentId', documentId);
  const found = existing.find((p) => p.groupId === groupId);
  if (found) {
    const updated = { ...found, access, grantedAt: nowIso(), grantedBy, consent: true };
    await putRecord(STORES.SHARING_PERMISSIONS, updated);
    return updated;
  }

  const perm = {
    id: generateId('share'),
    documentId,
    groupId,
    access,
    grantedBy,
    consent: true,
    grantedAt: nowIso(),
  };
  await putRecord(STORES.SHARING_PERMISSIONS, perm);
  return perm;
}

export async function revokeSharingPermission(permissionId) {
  return deleteRecord(STORES.SHARING_PERMISSIONS, permissionId);
}

export async function canViewDocument(doc, userId = 'user_owner_local') {
  if (!doc) return false;
  if (doc.ownerId === userId) return true;
  if (doc.workspace === WORKSPACES.PERSONAL) {
    const perms = await listSharingPermissions(doc.id);
    return perms.length > 0;
  }
  if (doc.workspace === WORKSPACES.GROUP && doc.groupId) {
    const members = await listGroupMembers(doc.groupId);
    return members.some((m) => m.userId === userId);
  }
  return false;
}

export async function canEditDocument(doc, userId = 'user_owner_local') {
  if (!doc) return false;
  if (doc.ownerId === userId) return true;
  const perms = await listSharingPermissions(doc.id);
  return perms.some((p) => p.access === ROLES.EDITOR || p.access === ROLES.OWNER);
}
