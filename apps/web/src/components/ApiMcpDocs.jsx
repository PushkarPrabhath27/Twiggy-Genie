import React, { useState } from 'react';

const COMMERCE_ENDPOINTS = [
  { method: 'GET', path: '/api/restaurants', desc: 'Search open/closed kitchens with policy-verified dishes. Supports query, cuisine, veg, min_spice_level, min_rating, max_price, max_eta_minutes.' },
  { method: 'GET', path: '/api/restaurants/:id/menu', desc: 'Fetch a restaurant’s full menu with allergen, diet, spice level, and prep + distance-based ETA.' },
  { method: 'GET', path: '/api/cart', desc: 'Read the authenticated user’s active cart with canonical line items and cart_version.' },
  { method: 'POST', path: '/api/cart', desc: 'Add, set, or remove dishes with optimistic concurrency (expected_cart_version) and server-side safety checks.' },
  { method: 'POST', path: '/api/orders/preview', desc: 'Freeze a quote and mint a single-use, 5-minute confirmation_id bound to cart/profile state.' },
  { method: 'POST', path: '/api/orders', desc: 'Place a simulated order. Requires a valid confirmation_id (orders > ₹2,000 require a second confirmation).' },
  { method: 'GET', path: '/api/orders', desc: 'List the user’s order history including dish & restaurant lines.' },
  { method: 'GET', path: '/api/orders/:id', desc: 'Track a single order, its items, and ordered lifecycle events.' },
  { method: 'GET', path: '/api/orders/:id/events', desc: 'SSE live stream pushing PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED (supports Last-Event-ID).' },
  { method: 'POST', path: '/api/orders/:id/cancel', desc: 'Cancel an eligible order before delivery (validated UUID, row-locked against simulator races).' },
];

const MCP_TOOLS = [
  { name: 'search_restaurants', args: 'query?, cuisine?, veg?, min_rating?, max_price?, max_eta_minutes?', desc: 'Filters restaurants & dishes safely against the user’s saved profile.' },
  { name: 'get_menu', args: 'restaurant_id', desc: 'Returns dish eligibility, allergens, spice level, price, and computed ETA.' },
  { name: 'add_to_cart', args: 'dish_id, quantity', desc: 'Blocks closed kitchens, diet conflicts, and allergens deterministically in code.' },
  { name: 'view_cart', args: '—', desc: 'Returns current cart lines, total_inr, and cart_version.' },
  { name: 'preview_order', args: '—', desc: 'Returns a quoted total and server-side 5-min confirmation_id.' },
  { name: 'place_order', args: 'confirmation_id', desc: 'Cannot succeed without a valid preview confirmation_id; enforces 2-step approval > ₹2,000.' },
  { name: 'track_order', args: 'order_id?', desc: 'Returns latest status, event log, and persisted order lines.' },
  { name: 'cancel_order', args: 'order_id (UUID)', desc: 'Cancels an active order safely under a PostgreSQL row lock.' },
];

const FLOW_STEPS = [
  { id: 'genie', label: 'Genie', className: 'is-genie' },
  { id: 'tools', label: 'MCP Tools', className: 'is-tools' },
  { id: 'safety', label: 'Safety Checks', className: 'is-safety' },
  { id: 'kitchen', label: 'Kitchen', className: 'is-kitchen' },
];

function TerminalSnippet({ id, title, code, copied, onCopy }) {
  const isCopied = copied === id;
  const isFailed = copied === `${id}-failed`;
  const buttonLabel = isCopied ? 'Copied ✓' : isFailed ? 'Copy failed' : 'Copy curl';
  const buttonClass = `docs-terminal-copy${isCopied ? ' is-copied' : isFailed ? ' is-failed' : ''}`;

  return (
    <div className="docs-terminal">
      <div className="docs-terminal-bar">
        <div className="docs-terminal-left">
          <span className="docs-terminal-dots" aria-hidden="true">
            <span className="docs-terminal-dot is-chilli" />
            <span className="docs-terminal-dot is-mango" />
            <span className="docs-terminal-dot is-mint" />
          </span>
          <span className="docs-terminal-title">{title}</span>
        </div>
        <button type="button" className={buttonClass} onClick={() => onCopy(id, code)}>
          {buttonLabel}
        </button>
      </div>
      <pre className="docs-terminal-body">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function ApiMcpDocs() {
  const [tab, setTab] = useState('mcp');
  const [copied, setCopied] = useState('');
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://twiggy-genie-c98s.onrender.com';

  const tokenCurl = `curl -sS -X POST "${origin}/api/eval/token" \\
  -H "Content-Type: application/json" \\
  -d '{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}'`;

  const searchCurl = `curl -sS "${origin}/api/restaurants?cuisine=South%20Indian&veg=veg&max_price=350" \\
  -H "Authorization: Bearer <TOKEN>"`;

  const claudeConfig = JSON.stringify({
    mcpServers: {
      'twiggy-genie': {
        url: `${origin}/mcp`,
        headers: { Authorization: 'Bearer <PASTE_YOUR_TOKEN_HERE>' },
      },
    },
  }, null, 2);

  const callToolCurl = `curl -sS -X POST "${origin}/mcp" \\
  -H "Authorization: Bearer <TOKEN>" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`;

  async function copy(id, text) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setCopied(`${id}-failed`);
    }
  }

  function onTabKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
    const current = tabs.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    tabs[next]?.click();
    tabs[next]?.focus();
  }

  return (
    <section id="docs" className="docs-section container" aria-label="API and MCP Reference">
      <details className="docs-disclosure">
        <summary>Connect Claude, Cursor &amp; API (MCP Guide · For developers) <span aria-hidden="true">↗</span></summary>
        <div className="docs-card">
          <div className="docs-head">
            <div>
              <span className="wizard-kicker">Plug Twiggy Genie into any AI assistant</span>
              <h2>MCP Server &amp; Commerce REST API</h2>
              <p className="muted-note m-0">No prior MCP experience needed — get a free token, paste the config into Claude Desktop, Cursor, or MCP Inspector, and start ordering safely.</p>
            </div>
            <div className="docs-tabs" role="tablist" aria-label="Documentation sections" onKeyDown={onTabKeyDown}>
              <button
                id="docs-tab-mcp"
                aria-controls="docs-tab-panel"
                tabIndex={tab === 'mcp' ? 0 : -1}
                type="button"
                role="tab"
                aria-selected={tab === 'mcp'}
                className={tab === 'mcp' ? 'active' : ''}
                onClick={() => setTab('mcp')}
              >
                MCP Server
              </button>
              <button
                id="docs-tab-api"
                aria-controls="docs-tab-panel"
                tabIndex={tab === 'api' ? 0 : -1}
                type="button"
                role="tab"
                aria-selected={tab === 'api'}
                className={tab === 'api' ? 'active' : ''}
                onClick={() => setTab('api')}
              >
                Commerce API
              </button>
            </div>
          </div>

          <div className="docs-flow" role="img" aria-label="Request flow: Genie to MCP Tools to Safety Checks to Kitchen">
            {FLOW_STEPS.map((node, index) => (
              <React.Fragment key={node.id}>
                <span className={`docs-flow-node ${node.className}`}>{node.label}</span>
                {index < FLOW_STEPS.length - 1 && (
                  <span className="docs-flow-arrow" aria-hidden="true">
                    <span className="docs-flow-pulse" />
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>

          {tab === 'mcp' ? (
            <div id="docs-tab-panel" role="tabpanel" aria-labelledby="docs-tab-mcp" className="docs-body">
              <div className="docs-meta-grid">
                <div className="docs-stat"><span>Endpoint (Streamable HTTP)</span><code>{origin}/mcp</code></div>
                <div className="docs-stat"><span>Auth Header</span><code>Authorization: Bearer &lt;TOKEN&gt;</code></div>
                <div className="docs-stat"><span>Guardrails</span><strong>Server-side · Typed Zod Schemas</strong></div>
              </div>

              <TerminalSnippet
                id="token"
                title="Step 1 · Mint a free personal bearer token (copy & run in terminal)"
                code={tokenCurl}
                copied={copied}
                onCopy={copy}
              />

              <TerminalSnippet
                id="claude-cfg"
                title="Step 2 · Paste into Claude Desktop / Cursor MCP config (mcp.json)"
                code={claudeConfig}
                copied={copied}
                onCopy={copy}
              />

              <TerminalSnippet
                id="mcp-list"
                title="Step 3 · Verify all 8 tools from terminal (or ask your AI to search veg dosa under ₹300)"
                code={callToolCurl}
                copied={copied}
                onCopy={copy}
              />

              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead>
                    <tr><th>Tool</th><th>Inputs</th><th>Behavior &amp; Guardrails</th></tr>
                  </thead>
                  <tbody>
                    {MCP_TOOLS.map(t => (
                      <tr key={t.name}>
                        <td><code>{t.name}</code></td>
                        <td><code>{t.args}</code></td>
                        <td>{t.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div id="docs-tab-panel" role="tabpanel" aria-labelledby="docs-tab-api" className="docs-body">
              <TerminalSnippet
                id="search"
                title="Example: filter restaurants with ETA & diet checks"
                code={searchCurl}
                copied={copied}
                onCopy={copy}
              />

              <div className="docs-meta-grid">
                <div className="docs-stat"><span>ETA Formula</span><strong>prep_minutes + distance travel time</strong></div>
                <div className="docs-stat"><span>Lifecycle</span><strong>PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED</strong></div>
                <div className="docs-stat"><span>Closed Rule</span><strong>Rejected in code (add/preview/place)</strong></div>
              </div>

              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead>
                    <tr><th>Method</th><th>Endpoint</th><th>Purpose</th></tr>
                  </thead>
                  <tbody>
                    {COMMERCE_ENDPOINTS.map(ep => (
                      <tr key={`${ep.method}-${ep.path}`}>
                        <td><span className={`method-badge ${ep.method.toLowerCase()}`}>{ep.method}</span></td>
                        <td><code>{ep.path}</code></td>
                        <td>{ep.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}
