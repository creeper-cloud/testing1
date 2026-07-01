# 🛍️ HZ Inventory - The Smartest Shop Manager on the Block! 🚀

Welcome to **HZ Inventory**—the digital brain your store has always deserved! Say goodbye to messy paper receipts and confusing spreadsheets. Whether you're running a boutique, an electronics store, or a bustling grocery shop, this app makes managing your business insanely easy (and kind of fun).

---

## 🌟 Awesome Features (With Examples!)

### 🛒 1. Point of Sale (Receipts made easy!)
Ring up customers like a pro.
* **Example:** A customer walks in to buy a keyboard and a mouse. You quickly search "key...", click the item, add the mouse, apply a 10% discount, and BOOM—receipt generated!

### 🔄 2. Hassle-Free Returns
Mistakes happen, and returns shouldn't be a nightmare.
* **Example:** Customer brings back that keyboard. You just find their receipt, hit "Return Item", and the app automatically updates your stock and calculates the refund. 

### 📡 3. Magic Offline Mode (No Internet? No Problem!)
Ever had your WiFi die while ringing up a huge sale? Panic over.
* **Example:** If your internet cuts out, the app *keeps working*. You can still sell items and make receipts. Once your internet comes back, the app automatically beams all your changes up to the cloud. Magic! 🪄

### 📦 4. Smart Stock Tracking
Never accidentally sell something you don't have.
* **Example:** When you sell 5 pairs of headphones, the app subtracts 5 from your stock in real-time. If stock drops below a certain number, it warns you to order more!

### 👤 5. Customer & Shopkeeper Tabs
Run a tab for your regulars.
* **Example:** "John" comes in every day but pays once a month. You can assign purchases to his account and track exactly how much credit he owes you.

---

## 👑 How to get the Admin Code (Becoming the Boss)

Wondering how to get Admin privileges? It’s completely automatic!
**The very first person to create an account in the app is instantly promoted to Admin.** 
Once you are the Admin, you can manually invite staff and set them as "Sellers" or "Viewers".

---

## 🛠️ How to Setup Environment Variables (`.env.local`)

Before running the app, you need to tell it where your database and storage live. 
Create a file named `.env.local` in the main folder and add these lines:

```env
# 1. Convex (Your Database)
# Get this when you run `npx convex dev` for the first time
CONVEX_DEPLOYMENT=your-convex-deployment-name
NEXT_PUBLIC_CONVEX_URL=https://your-convex-url.convex.cloud

# 2. Cloudflare R2 (For uploading images of your products)
R2_ACCOUNT_ID=your_account_id
R2_ACCESS_KEY_ID=your_access_key
R2_SECRET_ACCESS_KEY=your_secret_key
R2_BUCKET_NAME=hzshop
R2_PUBLIC_URL=https://your-r2-public-url.dev
```
*(Don't worry, the app will still run if you don't have R2 image uploads set up immediately, but you'll need the Convex keys!)*

---

## 💻 How to Run Locally (On Your Computer)

Ready to test it out? Here is exactly how to run it on your own machine.

**Step 1:** Make sure you have [Node.js](https://nodejs.org/) installed.
**Step 2:** Open your terminal and run this command to download all the required packages:
```bash
npm install
```
**Step 3:** Start your Convex database (this will also help you get your `.env.local` variables):
```bash
npx convex dev
```
**Step 4:** In a *second* terminal window, start the app itself:
```bash
npm run dev
```
**Step 5:** Open your browser and go to **http://localhost:3000**. Boom! You're in.

---

## 🌍 How to Setup and Deploy on Vercel

Want to put your app on the internet so you can access it from your phone at the beach? 🏖️ Vercel is the easiest way.

1. Create a free account on [Vercel.com](https://vercel.com).
2. Upload this project to a GitHub repository.
3. In Vercel, click **"Add New Project"** and select your GitHub repository.
4. **Important:** Before clicking deploy, go to the "Environment Variables" section in Vercel. Copy all the variables from your `.env.local` file and paste them into Vercel.
5. Hit **Deploy**! 
6. Wait 2 minutes, and Vercel will give you a live `.vercel.app` URL. 

Your shop is now live to the world! 🎉
