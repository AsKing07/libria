/**
 * Préparation d'un chapitre avant son affichage : neutraliser ce qui s'exécute, appliquer la taille
 * du texte et les couleurs.
 *
 * epub.js affiche chaque chapitre dans une iframe de la même origine, et Safari exige d'y autoriser
 * les scripts pour transmettre les clics et les touches : sans nettoyage, un EPUB piégé aurait accès
 * à la session. Il y a donc deux barrières : ce nettoyage, et une politique (CSP) qui interdit tout
 * script, placée en tête de la page. Le lecteur n'ouvre de toute façon que des livres de Gutenberg.
 */

const XHTML = 'http://www.w3.org/1999/xhtml';
const CSP =
  "default-src 'none'; img-src blob: data:; media-src blob: data:; font-src blob: data:; style-src blob: data: 'unsafe-inline'";

const FORBIDDEN_ELEMENTS = new Set([
  'script',
  'iframe',
  'frame',
  'object',
  'embed',
  'form',
  'noscript',
  'template',
  // Une redirection (http-equiv="refresh") remplacerait le livre ; aucune autre ne nous sert.
  'meta',
]);
const URL_ATTRIBUTES = new Set(['href', 'src', 'action', 'formaction', 'to', 'values']);
// eslint-disable-next-line no-control-regex -- les navigateurs ignorent ces caractères devant « javascript: »
const ACTIVE_URL = /^[\s\u0000-\u001f]*(?:javascript|vbscript|data:text\/html)/i;

const isForbidden = (element: Element): boolean => {
  const name = element.localName.toLowerCase();
  return FORBIDDEN_ELEMENTS.has(name) || (name === 'base' && !element.hasAttribute('href'));
};

const isActiveAttribute = (attribute: Attr): boolean => {
  const name = attribute.localName.toLowerCase();
  return (
    name.startsWith('on') ||
    name === 'srcdoc' ||
    name === 'ping' ||
    (URL_ATTRIBUTES.has(name) && ACTIVE_URL.test(attribute.value))
  );
};

/** Retire du chapitre tout ce qui peut s'exécuter, et complète sa langue pour les lecteurs d'écran. */
export function sanitizeChapter(doc: Document, language: string): void {
  // Le chapitre est lu comme du XML puis réaffiché comme du HTML : un script caché dans un
  // commentaire, une section CDATA ou une instruction, inerte ici, deviendrait actif.
  const walker = doc.createTreeWalker(
    doc,
    NodeFilter.SHOW_COMMENT |
      NodeFilter.SHOW_CDATA_SECTION |
      NodeFilter.SHOW_PROCESSING_INSTRUCTION,
  );
  const hidden: CharacterData[] = [];
  while (walker.nextNode()) hidden.push(walker.currentNode as CharacterData);
  for (const node of hidden) {
    if (node.nodeType === Node.CDATA_SECTION_NODE) node.replaceWith(doc.createTextNode(node.data));
    else node.remove();
  }

  for (const element of [...doc.querySelectorAll('*')]) {
    if (isForbidden(element)) {
      element.remove();
      continue;
    }
    for (const attribute of [...element.attributes]) {
      if (isActiveAttribute(attribute)) element.removeAttributeNode(attribute);
    }
  }

  const root = doc.documentElement;
  if (!root.getAttribute('lang')) {
    root.setAttribute('lang', root.getAttribute('xml:lang') ?? language);
  }
  if (!doc.querySelector('head')) root.prepend(doc.createElementNS(XHTML, 'head'));
}

export interface ChapterStyle {
  fontSize: number;
  night: boolean;
  /** Couleurs réelles : les variables CSS de l'application n'entrent pas dans l'iframe. */
  paper: string;
  ink: string;
  link: string;
}

/** Georgia, repli de --font-read : les polices de l'application n'entrent pas dans l'iframe. */
function chapterCss(style: ChapterStyle): string {
  const night = `
    body * { color: inherit !important; background-color: transparent !important; border-color: currentColor !important; }
    img, svg { background: #fff; }`;
  return `
    html { font-size: ${style.fontSize}% !important; color-scheme: ${style.night ? 'dark' : 'light'}; }
    body { font-family: Georgia, serif; font-size: 1rem !important; line-height: 1.6; overflow-wrap: break-word;
      background: ${style.paper} !important; color: ${style.ink} !important; }
    ${style.night ? night : ''}
    a[href], a[href] * { color: ${style.link} !important; }
    html body img, html body svg { max-width: 100% !important; max-height: 95vh !important;
      object-fit: contain; box-sizing: border-box; break-inside: avoid; }`;
}

/** Ajoute le style du lecteur, puis place la politique de sécurité avant tout le reste. */
export function finishChapter(html: string, style: ChapterStyle): string {
  const styled = html.replace('</head>', () => `<style>${chapterCss(style)}</style></head>`);
  return `<meta http-equiv="Content-Security-Policy" content="${CSP}">${styled}`;
}
