import { render } from "preact-render-to-string"
import { QuartzEmitterPlugin } from "../types"
import { QuartzComponentProps } from "../../components/types"
import { ArticleTitle, Content, ContentMeta } from "../../components"
import { FullSlug } from "../../util/path"
import { write } from "./helpers"

// Emits lite/<slug>.html: title, date and article only. No JS, fonts or sidebars.
// Meant for fast link previews (e.g. are.na screenshots). Not indexed.
// The lite page sits one folder level deeper than the real one, so relative links/images
// in the article are rewritten to still resolve (see `prefix` below).
export const LitePage: QuartzEmitterPlugin = () => {
  const Article = Content()
  const Title = ArticleTitle()
  const Meta = ContentMeta()
  return {
    name: "LitePage",
    getQuartzComponents: () => [],
    async *emit(ctx, content, resources) {
      const cfg = ctx.cfg.configuration
      const allFiles = content.map((c) => c[1].data)
      for (const [tree, file] of content) {
        const slug = file.data.slug!
        if (slug.startsWith("lite/")) {
          throw new Error(
            `LitePage: content "${slug}" collides with the generated lite/ folder; rename it`,
          )
        }
        if (slug.endsWith("/index") || slug.startsWith("tags/")) continue
        const props: QuartzComponentProps = {
          ctx,
          fileData: file.data,
          externalResources: resources,
          cfg,
          children: [],
          tree,
          allFiles,
        }
        // lite/<dir>/ -> root is one "../" per slug segment; prefix then re-enters <dir>/
        const up = "../".repeat(slug.split("/").length)
        const prefix = up + slug.slice(0, slug.lastIndexOf("/") + 1)
        const body = render(
          <>
            <Title {...props} />
            <Meta {...props} />
            <Article {...props} />
          </>,
        )
          .replace(/(\s(?:href|src)=")(\.{1,2}\/)/g, `$1${prefix}$2`)
          .replace(
            /<iframe\b[^>]*?\bsrc="([^"]*)"[^>]*>(?:<\/iframe>)?/g,
            '<p><a href="$1">embedded content: $1</a></p>',
          )
        const html =
          "<!DOCTYPE html>\n" +
          render(
            <html lang={cfg.locale}>
              <head>
                <meta charSet="utf-8" />
                <title>{file.data.frontmatter?.title ?? slug}</title>
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <meta name="robots" content="noindex" />
                <link rel="stylesheet" href={up + "index.css"} />
                <style>{"html{font-size:125%}"}</style>
              </head>
              <body data-slug={slug}>
                <div class="page" style="max-width:1000px;padding:0 1rem">
                  <div dangerouslySetInnerHTML={{ __html: body }} />
                  <hr />
                  <p>
                    <a href={up + slug}>view full-featured version of this page</a>
                  </p>
                </div>
              </body>
            </html>,
          )
        yield write({ ctx, content: html, slug: `lite/${slug}` as FullSlug, ext: ".html" })
      }
    },
  }
}
