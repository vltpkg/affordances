export type AffordanceAttributes = {
  'data-affordances-action': string
  'data-affordances-input'?: string
}

// the attributes that mark the element(s) a person would use for an action, for DOM-reading agents and the dev
// overlay: spread them on the control itself, or on a display: contents wrapper around it
export const affordance = (name: string, input?: Record<string, unknown>): AffordanceAttributes =>
  input
    ? { 'data-affordances-action': name, 'data-affordances-input': JSON.stringify(input) }
    : { 'data-affordances-action': name }
