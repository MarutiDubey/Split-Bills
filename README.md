# Split Bills (INT-03)

**Assessment ID:** INT-03  
**Stack:** Node.js, Express.js, PostgreSQL, React (Vite)  
**Database:** PostgreSQL (Supabase / Local PostgreSQL)

## Demo Users

| Name | Email | Password |
| :--- | :--- | :--- |
| Amit Sharma | `amit@example.com` | `password123` |
| Riya Verma | `riya@example.com` | `password123` |
| Kabir Patel | `kabir@example.com` | `password123` |

## How to Run

### 1. Backend
```bash
cd backend
npm install
```
Copy `backend/.env.example` to `backend/.env` and add your `DATABASE_URL` and `JWT_SECRET`.

Create tables and seed the 3 demo users:
```bash
npm run seed
```

Start the backend server:
```bash
npm run dev
```

Run unit tests:
```bash
npm test
```

### 2. Frontend
```bash
cd frontend
npm install
```
Copy `frontend/.env.example` to `frontend/.env`.

Start the frontend:
```bash
npm run dev
```

Open `http://localhost:5173`.

## Questions & Answers

### 1. How do you split an amount that doesn't divide equally, and why must the shares add up exactly?
All amounts are stored and calculated in integer paise. For `n` members, each member gets `Math.floor(amount / n)`, and the remaining `amount % n` paise are distributed 1 paisa each to the first `remainder` members (sorted by user ID). For example, `10000` paise (₹100) among 3 members splits into `3334 + 3333 + 3333`.

The shares must add up to the exact total so no money is created or lost due to rounding, keeping the sum of all group balances equal to zero.

### 2. Do you store balances or calculate them from expenses each time? What is the trade-off?
Balances are calculated dynamically from the group's expenses and settlements on each `GET /groups/:id` request.

- **Pros:** Expenses and settlements are the single source of truth, so balances never go out of sync.
- **Cons:** As the number of expenses grows very large, recalculating on every read is slower than reading a stored balance.

## Assumptions & Future Improvements

- **Assumptions:** Expenses are split equally among all current group members, and remainder paise are assigned in ascending order of user ID.
- **Skipped / Future Improvements:** Custom/unequal split percentages, adding/removing members after group creation, and pagination for large expense lists.
