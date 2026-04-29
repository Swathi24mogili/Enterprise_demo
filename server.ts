import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import fs from "fs";

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs, query, limit, serverTimestamp } from 'firebase/firestore';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize Firebase
  const firebaseConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
  const firebaseApp = initializeApp(firebaseConfig);
  const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

  // Sample Configuration Store (In-memory for now, could move to Firestore)
  let activeConfig = {
    id: "demo-app",
    name: "Enterprise Admin Hub",
    theme: {
      primary: "#3b82f6",
      borderRadius: "0.75rem",
      fontFamily: "Inter"
    },
    navigation: {
      links: [
        { label: "Overview", href: "/", icon: "home" },
        { label: "Inventory", href: "/inventory", icon: "database" },
        { label: "Customers", href: "/customers", icon: "users" },
      ]
    },
    i18n: {
      defaultLocale: "en",
      locales: ["en", "es"],
      resources: {
        en: { welcome: "Welcome", start: "Get Started" },
        es: { welcome: "Bienvenido", start: "Comenzar" }
      }
    },
    entities: {
      inventory: {
        title: "Inventory Items",
        description: "Manage your stock levels and product catalog.",
        fields: {
          name: { type: "string", label: "Product Name", required: true },
          sku: { type: "string", label: "SKU", required: true },
          quantity: { type: "number", label: "Stock Level" },
          status: { type: "select", label: "Status", options: ["In Stock", "Out of Stock", "Discontinued"] }
        }
      },
      customers: {
        title: "Customers",
        description: "Customer database.",
        fields: {
          name: { type: "string", label: "Name" },
          email: { type: "string", label: "Email" }
        }
      }
    },
    pages: {
      "/": {
        title: "Welcome to Enterprise Hub",
        layout: "default",
        blocks: [
          { id: "hero-1", type: "hero", props: { title: "Next-Gen Enterprise Platform", subtitle: "Manage your business with JSON-driven agility.", ctaText: "Get Started" } },
          { id: "stats-1", type: "stats", props: { stats: [ { label: "Total Revenue", value: "$4.8M" }, { label: "Active Users", value: "24.5k" }, { label: "Uptime", value: "99.9%" } ] } },
          { id: "notif-1", type: "notifications", props: {} }
        ]
      },
      "/inventory": {
        title: "Product Inventory",
        layout: "dashboard",
        blocks: [
          { id: "inv-table", type: "table", dataRef: "inventory", props: { title: "Product Catalog" } },
          { id: "inv-form", type: "form", dataRef: "inventory", props: { title: "Add New Product" } }
        ]
      },
      "/customers": {
        title: "Customer Management",
        layout: "default",
        blocks: [
          { id: "cust-import", type: "csv-import", dataRef: "customers", props: {} },
          { id: "cust-table", type: "table", dataRef: "customers", props: { title: "Customer List" } }
        ]
      }
    }
  };

  // --- API ROUTES ---

  // Get current app configuration
  app.get("/api/config", (req, res) => {
    res.json(activeConfig);
  });

  // Dynamic CRUD API
  app.get("/api/entities/:entityName", async (req, res) => {
    try {
      const { entityName } = req.params;
      const colRef = collection(db, "entities", entityName, "items");
      const q = query(colRef, limit(100));
      const snapshot = await getDocs(q);
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(items);
    } catch (error) {
      console.error(`Failed to fetch ${req.params.entityName}:`, error);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.post("/api/entities/:entityName", async (req, res) => {
    try {
      const { entityName } = req.params;
      const payload = req.body;

      // Validation layer driven by config
      const entityDef = activeConfig.entities[entityName];
      if (entityDef) {
        for (const [key, field] of Object.entries(entityDef.fields)) {
          if ((field as any).required && !payload[key]) {
            return res.status(400).json({ error: `Missing required field: ${key}` });
          }
        }
      }

      const colRef = collection(db, "entities", entityName, "items");
      const docRef = await addDoc(colRef, {
        ...payload,
        updatedAt: serverTimestamp()
      });

      res.json({ success: true, id: docRef.id });
    } catch (error) {
      console.error(`Failed to create ${req.params.entityName}:`, error);
      res.status(500).json({ error: "Failed to persist data" });
    }
  });

  // --- VITE MIDDLEWARE ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AppGenius Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
