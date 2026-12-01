// uniwind re-emits global.css on every file change. only import it from here (a module
// exporting nothing but a component) so fast refresh stops at this boundary instead of
// bubbling up to `_layout` (which exports `unstable_settings`) and reloading the app.
import "./global.css";

export const GlobalStyles = () => null;
