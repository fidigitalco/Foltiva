/** Collision-resistant local id (time-ordered prefix + random suffix). No network, no native module. */
export const createId = (prefix: string): string => {
  const time = Date.now().toString(36);
  let rand = '';
  for (let i = 0; i < 10; i += 1) {
    rand += Math.floor(Math.random() * 36).toString(36);
  }
  return `${prefix}_${time}${rand}`;
};
