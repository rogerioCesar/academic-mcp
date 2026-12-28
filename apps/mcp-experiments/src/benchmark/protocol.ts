import { benchmarkReference } from '../scenarios/reference.js';
import { hash } from './catalog.js';

// Domain-wide vocabulary, independent of the selected task and treatment.
export const vocabulary = {
  formats: ['BRAILLE', 'DIGITAL', 'PDF', 'PRINTED'],
  technologies: [
    'ADAPTED_KEYBOARD',
    'ADAPTED_MOUSE',
    'AUGMENTATIVE_COMMUNICATION',
    'BRAILLE_DISPLAY',
    'ERGONOMIC_EQUIPMENT',
    'SCREEN_MAGNIFIER',
    'SCREEN_READER',
    'SPEECH_TO_TEXT',
  ],
  categories: [
    'ACCESSIBILITY_CONSULTATION',
    'ACCESSIBLE_SOFTWARE',
    'ADAPTED_EQUIPMENT',
    'BRAILLE_ACCESSIBILITY',
    'COMMUNICATION_SUPPORT',
    'EQUIPMENT_REPLACEMENT',
    'ERGONOMIC_ADAPTATION',
    'MAGNIFICATION_RESOURCE',
  ],
};

const context = [
  'Current institutional time (UTC): ' + benchmarkReference + '.',
  'Institutional vocabulary (case-sensitive labels, not an exhaustive list of permitted values).',
  'Library accessibility formats: ' +
    vocabulary.formats.join(', ') +
    '. DIGITAL and PDF are distinct formats.',
  'Assistive technology types: ' + vocabulary.technologies.join(', ') + '.',
  'Accessibility request categories: ' + vocabulary.categories.join(', ') + '.',
].join('\n');

export function protocol(withContext: boolean) {
  const systemMessage = withContext ? context : null;
  return {
    version: 'protocol-v2',
    systemMessage,
    contextHash: hash(systemMessage),
  };
}
