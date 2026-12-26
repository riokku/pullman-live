/** Things to come, by name: each can be waited for before or after it's in. The first one in is kept. */
export class Waiting<Things extends object> {
  private readonly slots = new Map<keyof Things, { promise: Promise<unknown>; done: (thing: unknown) => void; fail: (why: unknown) => void }>();
  private lost: { why: unknown } | null = null;

  put<K extends keyof Things>(name: K, thing: Things[K]): void { this.slot(name).done(thing); }

  get<K extends keyof Things>(name: K): Promise<Things[K]> { return this.slot(name).promise as Promise<Things[K]>; }

  /** Says whatever isn't in yet won't be. */
  giveUp(why: unknown): void {
    this.lost = { why };
    for (const { fail } of this.slots.values()) fail(why);
  }

  private slot(name: keyof Things) {
    let slot = this.slots.get(name);
    if (!slot) {
      let done!: (thing: unknown) => void, fail!: (why: unknown) => void;
      const promise = new Promise<unknown>((yes, no) => { done = yes; fail = no; });
      promise.catch(() => { /* Dealt with by whoever's waiting. */ });
      this.slots.set(name, slot = { promise, done, fail });
      if (this.lost) fail(this.lost.why);
    }
    return slot;
  }
}
