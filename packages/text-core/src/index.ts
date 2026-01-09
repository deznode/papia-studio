/**
 * @papia-asr/text-core
 *
 * Shared types and utilities for Papia document bundles
 */

// Bundle types, constants, and utilities
export type {
  DocumentBundle,
  BundleMeta,
  DocumentContent,
  Segment,
  SegmentStatus,
  ReviewEvent,
  ReviewEventType,
  Version,
} from './bundle';

export { BUNDLE_VERSION, LANGUAGE, validateBundle } from './bundle';

// Annotation types
export type {
  Annotation,
  AnnotationType,
  AnnotationData,
} from './annotations';

// Glossary types
export type {
  GlossaryEntry,
  PartOfSpeech,
  GlossaryExample,
} from './glossary';
