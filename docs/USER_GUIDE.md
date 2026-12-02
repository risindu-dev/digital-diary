# User guide

## Before the first day

1. **Settings → You**: your name or business name, address, contact email. These print at the top of each invoice.
2. **Settings → Client**: who you bill and the email address invoices go to.
3. **Settings → Money and time**: currency, **time zone** (decides what "today" is), daily target hours, payment terms, tax.
4. **Settings → Invoice template / Email**: payment details, notes, and the email wording. These are defaults; each invoice can still be changed.
5. **Categories**: add the kinds of work you do (Development, Design, Meetings…) with an hourly rate each.

## Every day

The **Today** page shows the date, the hours logged so far, and a strip where each block is one entry sized by its time, with a dashed line at your daily target.

- **Timer**: type what you're starting, pick a category, press **Start**. Press **Stop and log** when you finish. It keeps running if you close the browser. Timers over 12 hours are capped, in case you forget one overnight.
- **Log work**: for work done without the timer. Enter the time spent as `1h 30m`, `1.5`, `90m` or `1:30`, or switch to start and end times.
- **Billable**: untick it for work you don't charge for. It still counts toward your hours but stays off the invoice.
- **Notes** are private and never appear on the invoice.
- Each entry has **Edit** and **Delete** buttons. Delete asks you to confirm first.

To fill in a past day, use the arrows next to the date, or open **Diary** and click the day.

## Seeing the month

- **Diary**: a calendar with hours per day and a colored bar showing the mix of categories.
- **Overview**: billable earnings, hours, days worked, a chart of hours per day against your target (hover a column for the breakdown), and what each category earned.

## Sending the monthly invoice

1. **Invoices → Create draft** for the month. Late in a month it suggests the current month; earlier, the month that just ended.
2. The draft has **one line per category**: total hours, the category's rate, and the tasks you spent most time on as the description.
3. Change anything you need:
   - Edit a line's name, description, hours or rate, remove it, or **Add a line**.
   - **Additional costs**: software seats, hosting, travel, anything you pass on.
   - **Discount** and **tax**.
   - Notes, payment details, footer, and the email's recipient, CC, subject and message.
   - Logged more time after creating the draft? **Refresh from diary** rebuilds the work lines and keeps everything else.
4. Check the **preview** on the right. Switch to **Email** to read the message as the client will.
5. **Save draft** whenever you like. **Approve** when it's right: the invoice locks so nothing changes by accident.
6. **Send** shows the recipient, subject, attachment and total once more. Confirm, and it goes out from your Gmail with the PDF attached. You'll find it in Gmail's Sent folder.

Need to change something after approving? **Reopen** turns it back into a draft. A sent invoice can be reopened, corrected and sent again, but it can't be deleted, so your records stay complete.

**PDF** downloads the invoice at any time. It reflects the last saved version.

## Placeholders

Notes, payment details, footer, subject and message can include these. They're filled in on the invoice and email:

| Placeholder         | Becomes                                                 |
| ------------------- | ------------------------------------------------------- |
| `{{clientName}}`    | The contact person, or the company if no contact is set |
| `{{invoiceNumber}}` | e.g. INV-2026-0007                                      |
| `{{period}}`        | e.g. November 2026                                      |
| `{{total}}`         | The amount due                                          |
| `{{totalHours}}`    | Hours billed, e.g. 141.25                               |
| `{{dueDate}}`       | e.g. Dec 16, 2026                                       |
| `{{senderName}}`    | Your name                                               |
| `{{businessName}}`  | Your business name                                      |

A misspelled placeholder is left exactly as typed, so you'll spot it in the preview.

## Invoice numbers

Numbers look like `INV-2026-0007`: prefix, year of the issue date, and a running number. Change the prefix or the next number in **Settings → Invoice template**, or edit the number on a draft.
