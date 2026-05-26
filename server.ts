import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { DatabaseState, Donation, Disbursement } from "./src/types";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, getDoc, setDoc, deleteDoc, getDocs, writeBatch } from "firebase/firestore";

const PORT = 3000;

// Load Firebase configuration from the generated applet config file
const configPath = path.join(process.cwd(), "firebase-applet-config.json");
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function getAdminPin(): Promise<string> {
  try {
    const adminDocRef = doc(db, "settings", "admin");
    const adminDocSnap = await getDoc(adminDocRef);
    if (!adminDocSnap.exists()) {
      const defaultPin = "78067806Jawad/";
      await setDoc(adminDocRef, { adminPin: defaultPin });
      return defaultPin;
    }
    const data = adminDocSnap.data();
    return data?.adminPin || "78067806Jawad/";
  } catch (error) {
    console.error("Error reading admin PIN from Firestore:", error);
    return "78067806Jawad/";
  }
}

async function setAdminPin(newPin: string): Promise<void> {
  try {
    await setDoc(doc(db, "settings", "admin"), { adminPin: newPin }, { merge: true });
  } catch (error) {
    console.error("Error writing admin PIN to Firestore:", error);
    throw error;
  }
}

async function getDonations(): Promise<Donation[]> {
  try {
    const snapshot = await getDocs(collection(db, "donations"));
    const list = snapshot.docs.map(doc => doc.data() as Donation);
    list.sort((a, b) => b.date.localeCompare(a.date));
    return list;
  } catch (error) {
    console.error("Error reading donations from Firestore:", error);
    return [];
  }
}

async function getDisbursements(): Promise<Disbursement[]> {
  try {
    const snapshot = await getDocs(collection(db, "disbursements"));
    const list = snapshot.docs.map(doc => doc.data() as Disbursement);
    list.sort((a, b) => b.date.localeCompare(a.date));
    return list;
  } catch (error) {
    console.error("Error reading disbursements from Firestore:", error);
    return [];
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Public endpoint for general users
  app.get("/api/public-data", async (req, res) => {
    try {
      const donations = await getDonations();
      const disbursements = await getDisbursements();
      
      // CRITICAL SECURITY CENSORSHIP: Strip out recipientName so public users can see the amount, 
      // purpose, and date but NEVER to whom the payment is sent.
      const publicDisbursements = disbursements.map(d => ({
        id: d.id,
        amount: d.amount,
        date: d.date,
        purpose: d.purpose,
        notes: d.notes,
        recipientName: "[Anonymized for Privacy]" // Fully Redacted
      }));

      res.json({
        donations,
        disbursements: publicDisbursements,
        stats: {
          totalDonations: donations.reduce((sum, item) => sum + item.amount, 0),
          totalDisbursements: disbursements.reduce((sum, item) => sum + item.amount, 0),
          donorsCount: donations.length,
          disbursementsCount: disbursements.length
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Verification Gate
  const adminGate = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    try {
      const pinHeader = req.headers["admin-pin"] || req.query.pin;
      const actualPin = await getAdminPin();
      if (pinHeader !== actualPin) {
        return res.status(401).json({ error: "Unauthorized: Invalid PIN." });
      }
      next();
    } catch (err: any) {
      res.status(500).json({ error: "Authorization error: " + err.message });
    }
  };

  // Verify Admin Access
  app.post("/api/admin/auth", adminGate, (req, res) => {
    res.json({ success: true, message: "Authorized Sadiqoon Admin Access Granted" });
  });

  // Admin state download (Includes unredacted recipientName)
  app.get("/api/admin/data", adminGate, async (req, res) => {
    try {
      const donations = await getDonations();
      const disbursements = await getDisbursements();
      const adminPin = await getAdminPin();
      res.json({
        donations,
        disbursements,
        adminPin
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Change Admin Pin
  app.post("/api/admin/change-pin", adminGate, async (req, res) => {
    try {
      const { newPin } = req.body;
      if (!newPin || String(newPin).trim().length < 4) {
        return res.status(400).json({ error: "PIN must be at least 4 digits." });
      }
      await setAdminPin(String(newPin).trim());
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Add / Update Donation
  app.post("/api/admin/donation", adminGate, async (req, res) => {
    try {
      const { donation } = req.body;
      if (!donation || !donation.donorName || !donation.amount || !donation.date) {
        return res.status(400).json({ error: "Missing required details." });
      }

      if (donation.id) {
        const docRef = doc(db, "donations", donation.id);
        const docSnap = await getDoc(docRef);
        if (!docSnap.exists()) {
          return res.status(404).json({ error: "Donation record not found." });
        }
        await setDoc(docRef, {
          id: donation.id,
          donorName: donation.donorName,
          amount: parseFloat(donation.amount),
          date: donation.date,
          notes: donation.notes || "",
          paymentMethod: donation.paymentMethod || "Easypaisa"
        }, { merge: true });
      } else {
        const id = "don_" + Date.now();
        const newDonation: Donation = {
          id,
          donorName: donation.donorName,
          amount: parseFloat(donation.amount),
          date: donation.date,
          notes: donation.notes || "",
          paymentMethod: donation.paymentMethod || "Easypaisa"
        };
        await setDoc(doc(db, "donations", id), newDonation);
      }

      const donations = await getDonations();
      const disbursements = await getDisbursements();
      const adminPin = await getAdminPin();
      res.json({ success: true, db: { donations, disbursements, adminPin } });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Delete Donation
  app.delete("/api/admin/donation/:id", adminGate, async (req, res) => {
    try {
      const { id } = req.params;
      await deleteDoc(doc(db, "donations", id));
      
      const donations = await getDonations();
      const disbursements = await getDisbursements();
      const adminPin = await getAdminPin();
      res.json({ success: true, db: { donations, disbursements, adminPin } });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Add / Update Disbursement
  app.post("/api/admin/disbursement", adminGate, async (req, res) => {
    try {
      const { disbursement } = req.body;
      if (!disbursement || !disbursement.amount || !disbursement.date || !disbursement.purpose || !disbursement.recipientName) {
        return res.status(400).json({ error: "Missing required educational disbursement details." });
      }

      if (disbursement.id) {
        const docRef = doc(db, "disbursements", disbursement.id);
        const docSnap = await getDoc(docRef);
        if (!docSnap.exists()) {
          return res.status(404).json({ error: "Disbursement log not found." });
        }
        await setDoc(docRef, {
          id: disbursement.id,
          amount: parseFloat(disbursement.amount),
          date: disbursement.date,
          purpose: disbursement.purpose,
          notes: disbursement.notes || "",
          recipientName: disbursement.recipientName
        }, { merge: true });
      } else {
        const id = "disb_" + Date.now();
        const newDisb: Disbursement = {
          id,
          amount: parseFloat(disbursement.amount),
          date: disbursement.date,
          purpose: disbursement.purpose,
          notes: disbursement.notes || "",
          recipientName: disbursement.recipientName
        };
        await setDoc(doc(db, "disbursements", id), newDisb);
      }

      const donations = await getDonations();
      const disbursements = await getDisbursements();
      const adminPin = await getAdminPin();
      res.json({ success: true, db: { donations, disbursements, adminPin } });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Delete Disbursement
  app.delete("/api/admin/disbursement/:id", adminGate, async (req, res) => {
    try {
      const { id } = req.params;
      await deleteDoc(doc(db, "disbursements", id));

      const donations = await getDonations();
      const disbursements = await getDisbursements();
      const adminPin = await getAdminPin();
      res.json({ success: true, db: { donations, disbursements, adminPin } });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Reset database representation back to empty settings
  app.post("/api/admin/reset-db", adminGate, async (req, res) => {
    try {
      const donationsSnap = await getDocs(collection(db, "donations"));
      const disSnap = await getDocs(collection(db, "disbursements"));

      const batch = writeBatch(db);
      donationsSnap.docs.forEach(docSnap => batch.delete(docSnap.ref));
      disSnap.docs.forEach(docSnap => batch.delete(docSnap.ref));
      
      const defaultPin = "78067806Jawad/";
      batch.set(doc(db, "settings", "admin"), { adminPin: defaultPin });
      
      await batch.commit();

      res.json({ 
        success: true, 
        db: { 
          donations: [], 
          disbursements: [], 
          adminPin: defaultPin 
        } 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite Integration & SPA asset fallback
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Sadiqoon portal operating cleanly at http://0.0.0.0:${PORT}`);
  });
}

startServer();

