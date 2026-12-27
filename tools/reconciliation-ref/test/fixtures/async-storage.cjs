// Exercise the asynchronous storage interface and internal error classification in HTTP tests.
const { setTimeout } = require('node:timers/promises');
const storage = require('../../storage');
const createStorage = storage.createStorage;
storage.createStorage = (...args) => {
  const instance = createStorage(...args);
  const hasProcessed = instance.hasProcessed.bind(instance);
  instance.hasProcessed = async (deviceId, ...rest) => {
    if (deviceId === 'syntax-error-fixture') throw new SyntaxError('Storage fixture error');
    const result = await hasProcessed(deviceId, ...rest);
    await setTimeout(25);
    return result;
  };
  return instance;
};
