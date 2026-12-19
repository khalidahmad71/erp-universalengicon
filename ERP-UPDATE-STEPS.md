# UEPL ERP — Security + CRM update (19 Dec 2026)

## Kya badla
1. **Login secure:** ab server khud Supabase se login verify karta hai aur ek signed cookie (`erp_session`) deta hai. Browser mein `erp_role` cookie badal kar koi MD nahi ban sakta.
2. **Unknown role = koi access nahi:** pehle jis user ka role match nahi hota tha (jaise QA_QC_ENGINEER, SALES_MANAGER) woh **MD** ban jaata tha. Ab designation sahi department role mein map hoti hai, aur bina role wala user login nahi kar sakta.
3. **Admin APIs locked:** login banana / password reset sirf IT Admin, IT Head, HR Manager (aur MD) kar sakte hain; payroll posting sirf HR / Finance. Login page se "Create IT Admin / HR Login" wala public form hata diya.
4. **Leads & CRM** module: `/leads` (Real Estate menu mein sabse upar).
5. **Duplicate pages:** `/billing` → `/contractor-billing`, `/ra` → `/client-billing`, `/contractor-bills` → `/contractor-billing`, `/approvals` → `/md-approvals`, `/users` (purana password table) → `/hr-provisioning`.
6. **Chhupe hue modules menu mein:** Vendor Master, MB, Plant & Machinery, Safety, QC, Customer Receipts, Customer Ledger, Land Bank & PBG/EMD, Ind AS 115 & RERA Gate, Accounting Approval Hub, Bank & Treasury, Cost & Budget Matrix, MIS Reports, Accounting Rules.
7. **Store menu theek kiya:** "Central Store & GRN" pehle `/grn` kholta tha, jo sirf challan print karta hai aur alag table (`materials`) mein stock badhata tha. Inventory page dusri table (`inventory`) se stock ghatata hai, isliye dono ka stock kabhi match nahi hota. Ab menu `/store` kholta hai (Approved PO → GRN → Inventory + Finance Ledger). Challan print alag item "Delivery Challan (Print)" hai.
8. QR verification page ab sirf receipt ki zaroori details dikhata hai.

## Live karne ke 3 steps

### Step 1 — Supabase SQL ✅ (19 Dec ko Claude ne chala diya)
Supabase Dashboard → SQL Editor → New query → `supabase-setup.sql` ka poora text paste karke **Run**.
Isse Leads tables banti hain aur database sirf logged-in staff ke liye khulta hai.
Neeche jo list aaye (agar kuch aaye), woh tables pehle se apne rules wali hain — ek baar dekh lein.

### Step 2 — Vercel setting ✅ (ERP_SESSION_SECRET add ho gaya)
Vercel → project `erp-universalengicon` → Settings → Environment Variables:
- `SUPABASE_SERVICE_ROLE_KEY` pehle se honi chahiye (login banane ke liye already use hoti hai).
- Naya add karein: `ERP_SESSION_SECRET` = koi bhi lamba random text (kam se kam 32 akshar). Production + Preview dono mein.

### Step 3 — Code push
VS Code mein Source Control → message likhein "Security fix + Leads CRM" → Commit → Sync/Push.
Vercel apne aap deploy karega (2–3 min).

## Deploy ke baad check
- Login karein → MD ko poora menu dikhe.
- Ek test site engineer login se `/finance` kholne par "Unauthorized" aana chahiye.
- Sab users ko ek baar dobara login karna padega (purani cookie ab nahi chalegi).

## Database mein kya mila aur theek hua (19 Dec)
- 29 tables bina login ke internet se padhi/badli ja sakti thi (anon key se). `profiles` mein koi bhi apna role MD kar sakta tha. Ab anon ko kisi table ka access nahi; sirf website ka enquiry form chalta hai.
- Paise post karne wale database functions (post_customer_payment waghera) bina login call ho sakte the — band.
- 7 tables par RLS band tha (employees, attendance, leave…) — chalu.
- Purani `enterprise_users` table (passwords wali) browser se poori band.
- Wapas lene ke liye: `supabase-rollback.sql`.
