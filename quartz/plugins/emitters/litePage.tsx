import { render } from "preact-render-to-string"
import { QuartzEmitterPlugin } from "../types"
import { QuartzComponentProps } from "../../components/types"
import { ArticleTitle, Content, ContentMeta } from "../../components"
import { FullSlug, joinSegments, pathToRoot } from "../../util/path"
import { write } from "./helpers"

// Emits <slug>-lite.html: the rendered article only, no JS, no fonts, no sidebars.
// Same directory depth as the real page, so relative links and images still resolve.
// Meant for fast link previews (e.g. are.na screenshots). Not indexed; canonical -> real page.
export const LitePage: QuartzEmitterPlugin = () => {
  const Article = Content()
  const Title = ArticleTitle()
  const Meta = ContentMeta()
  return {
    name: "LitePage",
    getQuartzComponents: () => [Article, Title, Meta],
    async *emit(ctx, content, resources) {
      const cfg = ctx.cfg.configuration
      const allFiles = content.map((c) => c[1].data)
      for (const [tree, file] of content) {
        const slug = file.data.slug!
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
        const root = pathToRoot(slug)
        const title = file.data.frontmatter?.title ?? slug
        const html = (
          "<!DOCTYPE html>\n" +
          render(
            <html lang={cfg.locale}>
              <head>
                <meta charSet="utf-8" />
                <title>{title}</title>
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <meta name="robots" content="noindex" />
                <link rel="canonical" href={`https://${cfg.baseUrl}/${slug}`} />
                <link rel="stylesheet" href={joinSegments(root, "index.css")} />
                <style>{`.page>#quartz-body{display:block;max-width:800px;margin:0 auto;padding:0 1rem}`}</style>
              </head>
              <body data-slug={slug}>
                <div id="quartz-root" class="page">
                  <div id="quartz-body">
                    <div class="center">
                      <Title {...props} />
                      <Meta {...props} />
                      <Article {...props} />
                      <hr />
                      <p>
                        <a href={`./${slug.split("/").pop()}`}>view full-featured version of this page</a>
                      </p>
                    </div>
                  </div>
                </div>
              </body>
            </html>,
          )
        ).replace(
          /<iframe\b[^>]*?\bsrc="([^"]*)"[^>]*>(?:<\/iframe>)?/g,
          '<p><a href="$1">embedded content: $1</a></p>',
        )
        yield write({ ctx, content: html, slug: `${slug}-lite` as FullSlug, ext: ".html" })
      }
    },
  }
}
