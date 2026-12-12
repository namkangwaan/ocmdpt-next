This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, install dependencies and run the development server with pnpm:

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

Use pnpm for all project scripts:

```bash
pnpm lint
pnpm build
pnpm start
```

## Next Phase Roadmap

- **Edu ID OAuth Integration**: Connect Thailand MOE Edu ID (`edu.id.th`) as Relying Party, auto-sync user `agencyId` with `affiliationSource = "EDUID"` (locking manual edits in `/profile`).
- **RBAC Menu & Role Expansion**: Finalize per-role menu permissions for `AGENCY` (สพป./สพม./ส่วนราชการ) and multi-role staff (`CLERK` + `STAFF`).
- **ส่งรายงานการประชุม (Meeting Minutes Submission)**: สำหรับบทบาท `AGENCY` (รอกำหนดรายละเอียดฟิลด์ข้อมูลที่ต้องบันทึก).
- **Additional Personnel Workflows**: Plan modules for ศึกษาต่อ/สำเร็จการศึกษา, เปลี่ยนตำแหน่ง/ย้าย, and related OTEPC tracking flows.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
