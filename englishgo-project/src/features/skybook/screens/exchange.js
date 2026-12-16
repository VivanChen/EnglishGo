// One battle scene plays a whole exchange: the blow, the twin swords' second
// cut and the counter, as in the old tactics games. The engine lists them as
// separate 'hit' effects, with the experience and gear notes each blow earns
// in between; this folds each run of them into one { type: 'exchange' } and
// moves those notes to just after it. Anything else in between (a line of
// dialogue, a tip) ends the run, so the story still plays in order.

// Notes that can wait until the scene is over.
const DEFERRABLE = new Set(['exp', 'gearup', 'guard', 'primed', 'levelup', 'loot']);

const opens = fx => fx.type === 'hit' && !fx.sweep;
const same = (a, b) => (a.uid === b.uid && a.target === b.target) || (a.uid === b.target && a.target === b.uid);
// A duel's blow, a sweep's or a second exchange starts its own scene. A sworn
// brother's support blow on the same target belongs to the striker's scene.
const continues = (first, fx) => fx.type === 'hit' && !fx.sweep && !fx.duel
  && ((same(first, fx) && (fx.follow || fx.counter)) || (fx.support && fx.target === first.target));

export function groupExchanges(list = []) {
  const out = [];
  for (let i = 0; i < list.length; i += 1) {
    const first = list[i];
    if (!opens(first)) { out.push(first); continue; }
    const beats = [first];
    const deferred = [];
    let pending = [];
    let last = i;
    for (let j = i + 1; j < list.length; j += 1) {
      const fx = list[j];
      if (!first.duel && continues(first, fx)) {
        beats.push(fx);
        deferred.push(...pending);
        pending = [];
        last = j;
      } else if (DEFERRABLE.has(fx.type)) pending.push(fx);
      else break;
    }
    out.push({ type: 'exchange', uid: first.uid, target: first.target, beats }, ...deferred);
    i = last;
  }
  return out;
}
