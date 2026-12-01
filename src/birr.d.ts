declare module '*.birr' {
  import type { ComponentDefinition } from 'birrstack-core';

  const definition: ComponentDefinition;
  export default definition;
}
