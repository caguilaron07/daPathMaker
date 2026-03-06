# daPathMaker

An MCP server for creating and modifying BlandAI call pathways conversationally with Claude.

## Prerequisites

- Node.js 20+
- A BlandAI API key ([bland.ai](https://www.bland.ai))

## Setup

```bash
npm install
cp .env.example .env
# Edit .env and add your BLAND_API_KEY
npm run build
```

## Configure with Claude Code

Add to your MCP config (`.claude/mcp.json` or `~/.claude/mcp.json`):

```json
{
  "mcpServers": {
    "daPathMaker": {
      "command": "node",
      "args": ["/absolute/path/to/daPathMaker/dist/index.js"],
      "env": {
        "BLAND_API_KEY": "your_bland_api_key"
      }
    }
  }
}
```

## Tools (20)

### Pathway management
| Tool | Description |
|---|---|
| `list_pathways` | List all pathways |
| `get_pathway` | Get pathway with full node/edge structure |
| `create_pathway` | Create an empty pathway |
| `create_pathway_with_structure` | Atomically create a pathway with all nodes and edges — validates before sending |
| `update_pathway` | Rename or update description |
| `delete_pathway` | Delete a pathway (requires `confirmed: true`) |
| `clone_pathway` | Duplicate a pathway under a new name |

### Node management
| Tool | Description |
|---|---|
| `list_nodes` | List all nodes in a pathway |
| `add_node` | Add a node to a pathway |
| `update_node` | Update a node's data fields |
| `delete_node` | Remove a node and all its connected edges |
| `get_node_template` | Get the required/optional fields for a node type |

### Edge management
| Tool | Description |
|---|---|
| `add_edge` | Connect two nodes |
| `update_edge` | Update an edge's label or condition |
| `delete_edge` | Remove a connection between nodes |

### Utility
| Tool | Description |
|---|---|
| `validate_pathway` | Validate pathway structure — returns all errors at once |
| `preview_pathway` | Generate a Mermaid flowchart diagram |
| `publish_pathway` | Validate then publish a pathway to make it live |
| `list_pathway_versions` | List version history |
| `restore_pathway_version` | Restore a pathway to a previous version |

## Node types

| Type | Required fields |
|---|---|
| Default | `text` |
| End Call | _(none)_ |
| Transfer Node | `transferNumber` (E.164) |
| Knowledge Base | `kbId`, `prompt` |
| Webhook | `url`, `method` |
| Custom Code | `code` |
| Scheduling | `calendarId` |

## Example session

> "Build a pathway that greets the caller, asks billing or support, routes to the right team, ends with a survey."

Claude will:
1. Call `get_node_template` for each node type needed
2. Build the full node+edge graph
3. Call `create_pathway_with_structure` to create it atomically
4. Call `preview_pathway` to show you the Mermaid diagram

> "Change the billing transfer number to +15551234567"

Claude will call `get_pathway`, find the node, call `update_node`.

> "Ship it"

Claude will call `validate_pathway` then `publish_pathway`.

## Development

```bash
npm test          # run all tests (103 tests across 10 files)
npm run typecheck # type check
npm run build     # compile to dist/
```
