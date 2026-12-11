// What the home page imports directly. The creativity-mode parts
// (CreativeHomeTop, its toggle, flip bands and useCreativeHome) are reached
// only through the page's next/dynamic import of CreativeHomeTop, so a build
// without the release flag neither ships them in the home bundle nor
// evaluates the creative store (which would write its localStorage key).
// Don't re-export them here.
export { HeroShapes } from './HeroShapes';
