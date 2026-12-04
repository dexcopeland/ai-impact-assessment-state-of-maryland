import { Fragment, type ReactNode } from "react";
import { GUIDE, type GuideHeading, type GuideNode } from "../guide/guide";
import { GUIDE_IMAGES } from "../guide/images";
import type { Run } from "../guide/markdown";
import { GuidePdfActions } from "./GuidePdfActions";
import { HashRoute } from "./route";

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, index) => {
    let node: ReactNode = run.code ? <code>{run.text}</code> : run.text;
    if (run.strong) node = <strong>{node}</strong>;
    if (run.href) {
      node =
        HashRoute.anchorId(run.href) !== null ? (
          <a href={run.href}>{node}</a>
        ) : (
          <a href={run.href} target="_blank" rel="noopener noreferrer">
            {node}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        );
    }
    return <Fragment key={index}>{node}</Fragment>;
  });
}

function Contents({ title, headings }: { title: string; headings: GuideHeading[] }) {
  const sections: { heading: GuideHeading; subs: GuideHeading[] }[] = [];
  for (const heading of headings) {
    if (heading.level === 2 || sections.length === 0) sections.push({ heading, subs: [] });
    else sections[sections.length - 1].subs.push(heading);
  }
  return (
    <nav id="guide-toc" className="guide-toc" aria-labelledby="guide-toc-title">
      <h3 id="guide-toc-title">{title}</h3>
      <ol>
        {sections.map(({ heading, subs }) => (
          <li key={heading.id}>
            <a href={`#${heading.id}`}>{heading.text}</a>
            {subs.length > 0 ? (
              <ol>
                {subs.map((sub) => (
                  <li key={sub.id}>
                    <a href={`#${sub.id}`}>{sub.text}</a>
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function GuideBlock({ node }: { node: GuideNode }) {
  switch (node.kind) {
    case "contents":
      return <Contents title={GUIDE.contentsTitle} headings={GUIDE.headings} />;
    case "heading": {
      // The page title is the h2, so guide sections start at h3.
      const Tag = node.level === 3 ? "h4" : "h3";
      return <Tag id={node.id}>{node.text}</Tag>;
    }
    case "paragraph":
      return (
        <p>
          <Runs runs={node.runs} />
        </p>
      );
    case "list": {
      const items = node.items.map((item, index) => (
        <li key={index}>
          <Runs runs={item} />
        </li>
      ));
      return node.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "table":
      return (
        <table>
          <thead>
            <tr>
              {node.header.map((cell, index) => (
                <th key={index} scope="col">
                  <Runs runs={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {node.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th key={index} scope="row">
                      <Runs runs={cell} />
                    </th>
                  ) : (
                    <td key={index}>
                      <Runs runs={cell} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "image": {
      const url = GUIDE_IMAGES[node.src];
      if (!url) return null;
      return (
        <figure>
          <img src={url.href} alt={node.alt} loading="lazy" width={1280} height={900} />
        </figure>
      );
    }
    case "rule":
      return <hr />;
    default: {
      const unexpected: never = node;
      return unexpected;
    }
  }
}

export function GuideScreen() {
  return (
    <article id="guide" className="flex max-w-3xl flex-col gap-4" aria-labelledby="section-heading">
      <h2
        id="section-heading"
        tabIndex={-1}
        className="text-2xl font-semibold text-primary outline-none"
      >
        {GUIDE.title}
      </h2>
      <GuidePdfActions />
      <div className="guide-body">
        {GUIDE.nodes.map((node, index) => (
          <GuideBlock key={index} node={node} />
        ))}
      </div>
    </article>
  );
}
