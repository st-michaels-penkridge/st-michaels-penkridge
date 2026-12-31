// Who is signed in and what every page needs to know about them, and the part of the screen a page draws in
import { h } from './ui.js';

export const main = h('div', { class: 'm-main' });
export const state = { access: null, names: {}, people: [], rotas: [], asked: [], signedIn: null, myId: null };
/** The groups this person is in, and whether any of them has a rota */
export const mine = () => state.rotas.filter((group) => state.access.rotas.includes(group.id));
export const onRota = () => mine().some((group) => group.kind === 'rota');
export const nameOf = (id) => state.names[id] || 'Someone';
