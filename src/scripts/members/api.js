// The members database. It loads as a file of its own, which the tests swap for made-up people (tests/fake-members.js).
export const api = (await import('./live.js')).liveApi();
