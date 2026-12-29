import MarkdownIt from "markdown-it";

// CMS bodies used hard line breaks before they supported Markdown.
const markdown = new MarkdownIt({ html: false, breaks: true });
const defaultValidateLink = markdown.validateLink.bind(markdown);
markdown.validateLink = (url) =>
  /^(?:https:\/\/|\/(?![/\\])|#)/i.test(url) && defaultValidateLink(url);

// The article template already provides its H1.
for (const type of ["heading_open", "heading_close"]) {
  markdown.renderer.rules[type] = (tokens, index, options, _env, renderer) => {
    if (tokens[index].tag === "h1") tokens[index].tag = "h2";
    return renderer.renderToken(tokens, index, options);
  };
}

// Keep comparison tables readable on narrow screens without clipping the article.
markdown.renderer.rules.table_open = () =>
  '<div class="blog-table" role="region" aria-label="Article comparison table" tabindex="0" style="overflow-x:auto"><table>\n';
markdown.renderer.rules.table_close = () => "</table></div>\n";

export function renderBlogBody(body) {
  return markdown.render(String(body || ""));
}
