#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// ─── CONFIG ──────────────────────────────────────────────────────────────────
// Fill these in with your Clover credentials before running
const CLOVER_API_TOKEN = process.env.CLOVER_API_TOKEN || "YOUR_API_TOKEN_HERE";
const CLOVER_MERCHANT_ID = process.env.CLOVER_MERCHANT_ID || "YOUR_MERCHANT_ID_HERE";
const CLOVER_BASE_URL = process.env.CLOVER_ENV === "sandbox"
  ? "https://apisandbox.dev.clover.com"
  : "https://api.clover.com";

// ─── CLOVER API HELPER ────────────────────────────────────────────────────────
async function cloverRequest(method, path, body = null) {
  const url = `${CLOVER_BASE_URL}/v3/merchants/${CLOVER_MERCHANT_ID}${path}`;
  const options = {
    method,
    headers: {
      Authorization: `Bearer ${CLOVER_API_TOKEN}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(url, options);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(`Clover API error ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

// ─── SERVER SETUP ─────────────────────────────────────────────────────────────
const server = new Server(
  { name: "clover-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// ─── LIST TOOLS ───────────────────────────────────────────────────────────────
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_categories",
      description: "List all menu categories in the Clover account",
      inputSchema: { type: "object", properties: {} },
    },
    {
      name: "get_items",
      description: "List all menu items. Optionally filter by category ID.",
      inputSchema: {
        type: "object",
        properties: {
          category_id: {
            type: "string",
            description: "Optional category ID to filter items",
          },
        },
      },
    },
    {
      name: "create_category",
      description: "Create a new menu category",
      inputSchema: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", description: "Name of the category" },
          sort_order: { type: "number", description: "Optional sort order" },
        },
      },
    },
    {
      name: "create_item",
      description: "Create a new menu item",
      inputSchema: {
        type: "object",
        required: ["name", "price"],
        properties: {
          name: { type: "string", description: "Name of the item" },
          price: {
            type: "number",
            description: "Price in CENTS (e.g. 999 = $9.99)",
          },
          description: { type: "string", description: "Item description" },
          category_id: {
            type: "string",
            description: "Category ID to assign this item to",
          },
          sku: { type: "string", description: "Optional SKU code" },
        },
      },
    },
    {
      name: "update_item",
      description: "Update an existing menu item (price, name, description, etc.)",
      inputSchema: {
        type: "object",
        required: ["item_id"],
        properties: {
          item_id: { type: "string", description: "ID of the item to update" },
          name: { type: "string", description: "New name" },
          price: { type: "number", description: "New price in CENTS" },
          description: { type: "string", description: "New description" },
          hidden: {
            type: "boolean",
            description: "Set to true to hide item, false to show",
          },
        },
      },
    },
    {
      name: "delete_item",
      description: "Delete a menu item by ID",
      inputSchema: {
        type: "object",
        required: ["item_id"],
        properties: {
          item_id: { type: "string", description: "ID of the item to delete" },
        },
      },
    },
    {
      name: "assign_item_to_category",
      description: "Assign an existing item to a category",
      inputSchema: {
        type: "object",
        required: ["item_id", "category_id"],
        properties: {
          item_id: { type: "string" },
          category_id: { type: "string" },
        },
      },
    },
  ],
}));

// ─── HANDLE TOOL CALLS ────────────────────────────────────────────────────────
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      // GET CATEGORIES
      case "get_categories": {
        const data = await cloverRequest("GET", "/categories?limit=100");
        const cats = (data.elements || []).map((c) => ({
          id: c.id,
          name: c.name,
          sortOrder: c.sortOrder,
        }));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(cats, null, 2),
            },
          ],
        };
      }

      // GET ITEMS
      case "get_items": {
        let path = "/items?limit=200&expand=categories";
        const data = await cloverRequest("GET", path);
        let items = (data.elements || []).map((i) => ({
          id: i.id,
          name: i.name,
          price: i.price,
          priceFormatted: `$${(i.price / 100).toFixed(2)}`,
          description: i.description || "",
          hidden: i.hidden,
          categories: (i.categories?.elements || []).map((c) => c.name),
        }));

        if (args.category_id) {
          items = items.filter((i) =>
            i.categories.some((c) => c.id === args.category_id)
          );
        }

        return {
          content: [{ type: "text", text: JSON.stringify(items, null, 2) }],
        };
      }

      // CREATE CATEGORY
      case "create_category": {
        const data = await cloverRequest("POST", "/categories", {
          name: args.name,
          sortOrder: args.sort_order ?? 0,
        });
        return {
          content: [
            {
              type: "text",
              text: `✅ Category created: "${data.name}" (ID: ${data.id})`,
            },
          ],
        };
      }

      // CREATE ITEM
      case "create_item": {
        const payload = {
          name: args.name,
          price: args.price,
          ...(args.description && { description: args.description }),
          ...(args.sku && { sku: args.sku }),
        };
        const item = await cloverRequest("POST", "/items", payload);

        // Assign to category if provided
        if (args.category_id) {
          await cloverRequest(
            "POST",
            `/categories/${args.category_id}/items`,
            { elements: [{ id: item.id }] }
          );
        }

        return {
          content: [
            {
              type: "text",
              text: `✅ Item created: "${item.name}" at $${(item.price / 100).toFixed(2)} (ID: ${item.id})`,
            },
          ],
        };
      }

      // UPDATE ITEM
      case "update_item": {
        const { item_id, ...fields } = args;
        const payload = {};
        if (fields.name !== undefined) payload.name = fields.name;
        if (fields.price !== undefined) payload.price = fields.price;
        if (fields.description !== undefined) payload.description = fields.description;
        if (fields.hidden !== undefined) payload.hidden = fields.hidden;

        await cloverRequest("POST", `/items/${item_id}`, payload);
        return {
          content: [
            {
              type: "text",
              text: `✅ Item ${item_id} updated successfully.`,
            },
          ],
        };
      }

      // DELETE ITEM
      case "delete_item": {
        await cloverRequest("DELETE", `/items/${args.item_id}`);
        return {
          content: [
            {
              type: "text",
              text: `✅ Item ${args.item_id} deleted.`,
            },
          ],
        };
      }

      // ASSIGN ITEM TO CATEGORY
      case "assign_item_to_category": {
        await cloverRequest(
          "POST",
          `/categories/${args.category_id}/items`,
          { elements: [{ id: args.item_id }] }
        );
        return {
          content: [
            {
              type: "text",
              text: `✅ Item ${args.item_id} assigned to category ${args.category_id}.`,
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (err) {
    return {
      content: [{ type: "text", text: `❌ Error: ${err.message}` }],
      isError: true,
    };
  }
});

// ─── START ────────────────────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Clover MCP server running...");
