let adapter = null;

export const configureRestaurantApi = nextAdapter => {
  adapter = nextAdapter;
};

const invoke = async (method, ...args) => {
  if (typeof adapter?.[method] !== 'function') {
    throw new Error(`Restaurant API method "${method}" is not configured.`);
  }
  return adapter[method](...args);
};

export const api = {
  getMenu: () => invoke('getMenu'),
  getTables: () => invoke('getTables'),
  getOrders: () => invoke('getOrders'),
  createOrder: payload => invoke('createOrder', payload),
  updateOrderItemStatus: (...args) => invoke('updateOrderItemStatus', ...args),
  openTable: (...args) => invoke('openTable', ...args),
  closeTable: (...args) => invoke('closeTable', ...args),
  checkoutTable: (...args) => invoke('checkoutTable', ...args),
};
