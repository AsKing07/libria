import { describe, expect, it } from 'vitest';
import { finishChapter, sanitizeChapter, type ChapterStyle } from './epub-chapter';

const style: ChapterStyle = {
  fontSize: 150,
  night: true,
  paper: '#202024',
  ink: '#e8e8e3',
  link: '#b3adff',
};

/** Suit le même chemin qu'epub.js : lecture en XML, nettoyage, texte, puis lecture en HTML. */
function render(chapter: string): { html: string; doc: Document } {
  const doc = new DOMParser().parseFromString(chapter, 'application/xhtml+xml');
  sanitizeChapter(doc, 'fr');
  const html = finishChapter(new XMLSerializer().serializeToString(doc.documentElement), style);
  return { html, doc: new DOMParser().parseFromString(html, 'text/html') };
}

const page = (head: string, body: string, before = ''): string =>
  `<html xmlns="http://www.w3.org/1999/xhtml">${before}<head><title>T</title>${head}</head><body>${body}</body></html>`;

describe('chapitre piégé', () => {
  const script = '<script>parent.pirate = 1</script>';

  it.each([
    ['un script', page(script, script)],
    ['un script en majuscules', page('', '<SCRIPT>parent.pirate = 1</SCRIPT>')],
    ['un commentaire', page('', '', `<!-->${script}-->`)],
    ['une section CDATA', page('', `<p><![CDATA[>${script}]]></p>`)],
    ['une instruction', page('', '', `<?x >${script}?>`)],
    ['une iframe', page('', '<iframe srcdoc="&lt;script&gt;1&lt;/script&gt;"></iframe>')],
  ])('ne garde pas %s actif', (_name, chapter) => {
    const { doc } = render(chapter);
    expect(doc.querySelectorAll('script, iframe')).toHaveLength(0);
  });

  it('retire les gestionnaires et les adresses « javascript: »', () => {
    const { doc } = render(
      page(
        '<meta http-equiv="refresh" content="0;url=https://exemple.test"/><meta HTTP-EQUIV="refresh" content="0;url=https://exemple.test"/>',
        '<img src="a.png" onerror="alert(1)"/><a href=" javascript:alert(1)">x</a><a href="ch2.xhtml">y</a>',
      ),
    );
    expect(doc.querySelector('img')?.hasAttribute('onerror')).toBe(false);
    const links = [...doc.querySelectorAll('a')].map((link) => link.getAttribute('href'));
    expect(links).toEqual([null, 'ch2.xhtml']);
    // Seule reste la politique de sécurité ajoutée par le lecteur.
    expect(doc.querySelectorAll('meta')).toHaveLength(1);
  });

  it('place la politique de sécurité avant tout le reste', () => {
    const { html } = render(page('', '<p>Texte</p>'));
    expect(html.startsWith('<meta http-equiv="Content-Security-Policy"')).toBe(true);
    expect(html).toContain("default-src 'none'");
  });
});

describe('mise en forme', () => {
  it('garde le texte et applique la taille et les couleurs', () => {
    const { html, doc } = render(page('', '<p>Longtemps, je me suis couché de bonne heure.</p>'));
    expect(doc.querySelector('p')?.textContent).toBe(
      'Longtemps, je me suis couché de bonne heure.',
    );
    expect(html).toContain('font-size: 150% !important');
    expect(html).toContain('#202024');
    expect(doc.documentElement.getAttribute('lang')).toBe('fr');
  });

  it('accepte un chapitre sans en-tête', () => {
    const { html } = render(
      '<html xmlns="http://www.w3.org/1999/xhtml"><body><p>A</p></body></html>',
    );
    expect(html).toContain('<style>');
  });
});
