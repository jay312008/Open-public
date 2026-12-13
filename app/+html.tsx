import React from 'react';
import { ScrollViewStyleReset } from 'expo-router/html';

export default function RootHtml({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, interactive-widget=resizes-content" />
        <meta name="theme-color" content="#FBE4E1" />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                background-color: #FFF6F4;
                margin: 0;
                padding: 0;
              }
              /* Lock the app to the visible viewport so the page itself never scrolls
                 (prevents the header drifting and a blank band under the composer when
                 the mobile browser toolbar or keyboard changes the viewport height). */
              html, body {
                position: fixed;
                inset: 0;
                width: 100%;
                height: 100%;
                overflow: hidden;
                overscroll-behavior: none;
              }
              #root {
                position: fixed;
                inset: 0;
                width: 100%;
                height: 100%;
                overflow: hidden;
                display: flex;
                flex-direction: column;
              }
              @media (prefers-color-scheme: dark) {
                html, body, #root {
                  background-color: #14171F;
                }
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
