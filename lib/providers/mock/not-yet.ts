/** Thrown by mock providers whose behaviour is built in a later milestone. */
export class NotImplementedYetError extends Error {
  constructor(what: string, milestone: string) {
    super(`${what} is built in ${milestone} (see docs/brief.md → Build milestones).`);
    this.name = "NotImplementedYetError";
  }
}
