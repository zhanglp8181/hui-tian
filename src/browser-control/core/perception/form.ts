import type { Observation } from './observe';
import type { ONode } from './outline';

export interface FormControl {
  ref: string;
  identity: string;
  name: string;
  role: string;
  value: string;
  states: string[];
  choices?: string;
}
export interface FormView {
  tabId: number;
  url: string;
  controls: FormControl[];
}

const allowed = new Set(['textbox', 'searchbox', 'spinbutton', 'combobox', 'date', 'radio', 'checkbox']);

// Project the same masked, printed AX nodes used by snapshot. Never return a hidden ref or raw DOM value.
export function formView(o: Observation): FormView | undefined {
  if (o.status !== 'complete') return;
  const shown = new Set(o.refs);
  const controls: FormControl[] = [];
  const walk = (nodes: ONode[]) => {
    let caption = '';
    for (const n of nodes) {
      if (n.kind === 'text') caption = n.name;
      if (n.ref && shown.has(n.ref) && allowed.has(n.role) && !n.masked && n.backendNodeId && n.loaderId) {
        const toggle = n.role === 'radio' || n.role === 'checkbox';
        const name = (n.role === 'radio' && caption ? caption + ' · ' : '') + n.name;
        const value = toggle ? String(n.states.includes('checked')) : (n.value ?? '');
        controls.push({
          ref: n.ref,
          identity: JSON.stringify([n.frameId, n.loaderId, n.backendNodeId]),
          name,
          role: n.role,
          value,
          states: n.states.filter(x => x !== 'focused' && x !== 'expanded' && x !== 'collapsed'),
          choices: n.choices,
        });
      }
      // The inner date segments are not distinct form values.
      if (n.role !== 'date') walk(n.children);
    }
  };
  walk(o.tree);
  if (controls.length > 0 && controls.length <= 300) return { tabId: o.tabId, url: o.url, controls };
  return undefined;
}
