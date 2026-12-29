export const ROLES = {
  OWNER: 'owner',
  MANAGER: 'manager',
  CASHIER: 'cashier',
  KITCHEN: 'kitchen',
};

const ROLE_LEVEL = {
  [ROLES.KITCHEN]: 1,
  [ROLES.CASHIER]: 2,
  [ROLES.MANAGER]: 3,
  [ROLES.OWNER]: 4,
};

export const PERMISSIONS = {
  MANAGE_MENU: [ROLES.MANAGER, ROLES.OWNER],
  MANAGE_TABLES: [ROLES.MANAGER, ROLES.OWNER],
  MANAGE_PROMOTIONS: [ROLES.MANAGER, ROLES.OWNER],
  MANAGE_INVENTORY: [ROLES.MANAGER, ROLES.OWNER],
  MANAGE_STAFF: [ROLES.MANAGER, ROLES.OWNER],
  VIEW_REPORTS: [ROLES.MANAGER, ROLES.OWNER],
  MANAGE_CUSTOMERS: [ROLES.MANAGER, ROLES.OWNER],
  MANAGE_SETTINGS_BASIC: [ROLES.MANAGER, ROLES.OWNER],
  MANAGE_SETTINGS_SENSITIVE: [ROLES.OWNER], // Bank account, PIN, ownership configs
  REFUND_INVOICE: [ROLES.MANAGER, ROLES.OWNER],
  MANUAL_HIGH_DISCOUNT: [ROLES.MANAGER, ROLES.OWNER],
  CANCEL_SENT_ITEM: [ROLES.MANAGER, ROLES.OWNER],
  EDIT_OPENING_CASH: [ROLES.MANAGER, ROLES.OWNER],
  ROTATE_QR_TOKEN: [ROLES.MANAGER, ROLES.OWNER],
};

export const getUserRole = (staffUser) => {
  const raw = String(staffUser?.staffRole || staffUser?.role || '').toLowerCase();
  if (raw === 'owner' || staffUser?.username === 'owner') return ROLES.OWNER;
  if (raw === 'manager' || staffUser?.username === 'manager') return ROLES.MANAGER;
  if (raw === 'kitchen') return ROLES.KITCHEN;
  return ROLES.CASHIER;
};

export const hasPermission = (staffUser, permissionKey) => {
  const allowed = PERMISSIONS[permissionKey];
  if (!allowed) return false;
  const role = getUserRole(staffUser);
  // Treat manager with isOwner flag or username manager as having owner-level access only if explicitly owner
  return allowed.includes(role);
};

export const isManagerOrOwner = (staffUser) => {
  const role = getUserRole(staffUser);
  return ROLE_LEVEL[role] >= ROLE_LEVEL[ROLES.MANAGER];
};

export const isOwner = (staffUser) => getUserRole(staffUser) === ROLES.OWNER;
