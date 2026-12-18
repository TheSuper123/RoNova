export const modulesKey = 'modules.v1';
export const optionalModules = Object.freeze(['discover', 'planner', 'lens', 'radar', 'creator', 'market']);

export const defaultModules = () => ({ order: [...optionalModules], hidden: [], safe: false });

export function parseModules(value) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.order)
    || !Array.isArray(value.hidden) || typeof value.safe !== 'boolean'
    || value.order.length !== optionalModules.length
    || new Set(value.order).size !== optionalModules.length
    || !value.order.every((item) => optionalModules.includes(item))
    || !value.hidden.every((item) => optionalModules.includes(item))
    || new Set(value.hidden).size !== value.hidden.length) {
    throw new Error('Invalid module settings.');
  }
  return { order: [...value.order], hidden: [...value.hidden], safe: value.safe };
}

export function shownModules(config, appearance) {
  return config.order.filter((item) => !config.hidden.includes(item)
    && (!config.safe || !['lens', 'radar', 'creator', 'market'].includes(item))
    && (item !== 'discover' || (appearance.discover && !appearance.focus)));
}
