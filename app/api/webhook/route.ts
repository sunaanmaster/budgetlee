import { NextRequest, NextResponse } from "next/server";
import { WhatsAppCloudAdapter } from "@/lib/adapters/WhatsAppCloudAdapter";
import { ExpenseService } from "@/lib/services/ExpenseService";
import { ExcelService } from "@/lib/services/ExcelService";
import { MongoService } from "@/lib/services/MongoService";
import { Message, MessageMedia } from "@/lib/types/wa";
import { connectToMongo } from "@/lib/utils/mongodb";
import {
  Expense,
  Budget,
  Conversation,
  Counter,
  User,
} from "@/lib/models/ExpenseModel";
import { CurrencyService } from "@/lib/services/CurrencyService";
import { CloudinaryService } from "@/lib/services/CloudinaryService";
import { DriveService } from "@/lib/services/DriveService";

const VERIFY_TOKEN = process.env.META_VERIFY_TOKEN || "";
const ACCESS_TOKEN = process.env.META_ACCESS_TOKEN || "";
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || "";
const GRAPH_VERSION = process.env.WABA_API_VERSION || "v20.0";

if (
  !process.env.GROQ_API_KEY ||
  !process.env.MONGO_URI ||
  !ACCESS_TOKEN ||
  !PHONE_NUMBER_ID ||
  !VERIFY_TOKEN
) {
  console.error(
    "❌ Missing required environment variables. Required: GROQ_API_KEY, MONGO_URI, META_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, META_VERIFY_TOKEN"
  );
}

// Initialize services
const adapter = new WhatsAppCloudAdapter({
  accessToken: ACCESS_TOKEN,
  phoneNumberId: PHONE_NUMBER_ID,
});
const mongoService = new MongoService();
const expenseService = new ExpenseService(adapter);
const excelService = new ExcelService(adapter);

// Optional services
let cloudinaryService: CloudinaryService | null = null;
try {
  cloudinaryService = new CloudinaryService();
} catch (e) {
  cloudinaryService = null;
}

let driveService: DriveService | null = null;
try {
  driveService = new DriveService();
} catch (e) {
  driveService = null;
}

// Dedup store for webhook message IDs
const processed = new Set<string>();

// GET handler for webhook verification
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("✅ Webhook verified");
    return new NextResponse(challenge || "", { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

// POST handler for receiving messages
export async function POST(request: NextRequest) {
  try {
    // Ensure MongoDB connection
    await connectToMongo();

    const payload = await request.json();
    console.log("➡️  Webhook POST received");

    const entries = payload.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const value = change.value || {};
        const messages = value.messages || [];
        const contacts = value.contacts || [];

        for (let i = 0; i < messages.length; i++) {
          const msg: any = messages[i];
          const contact = contacts[i] || contacts[0];
          const from = msg.from || contact?.wa_id;
          const msgId = msg.id;

          if (!from || !msgId) continue;
          if (processed.has(msgId)) continue;
          processed.add(msgId);

          // Trim processed set to prevent memory leaks
          if (processed.size > 2000) {
            const toDelete = Array.from(processed).slice(0, 1000);
            toDelete.forEach((id) => processed.delete(id));
          }

          // Handle different message types
          if (msg.type && from) {
            const body = msg.text?.body || msg.image?.caption || "";
            console.log(
              `📩 Incoming message [${msg.type}] from ${from}: ${body?.slice(
                0,
                120
              )}`
            );
          }

          // Persist incoming message log (non-blocking)
          try {
            const { LogService } = await import("@/lib/services/LogService");
            const type =
              msg.type === "text"
                ? "text"
                : msg.type === "image"
                ? "image"
                : msg.type === "document"
                ? "document"
                : "other";
            const body = msg.text?.body || msg.image?.caption || "";
            LogService.logIncoming({ userId: from, type, body });
          } catch {}

          if (msg.type === "text" && msg.text?.body) {
            const shim = makeMessageShim({ from, text: msg.text.body });
            await routeMessage(shim);
          } else if (msg.type === "image") {
            const caption = msg.image?.caption || "";
            const mediaId = msg.image?.id;
            const shim = makeMessageShim({ from, caption, mediaId });
            await routeMessage(shim);
          } else if (msg.type === "document") {
            const shim = makeMessageShim({ from, text: "help" });
            await routeMessage(shim);
          } else {
            await adapter.sendMessage(
              from,
              'Unsupported message type. Please send text like "Grocery 100" or an image of a receipt.'
            );
          }
        }
      }
    }

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("❌ Webhook processing error:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}

// Helper function to download media by ID
async function downloadMediaById(mediaId: string): Promise<MessageMedia> {
  const metaRes = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${mediaId}`,
    {
      headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
    }
  );

  if (!metaRes.ok)
    throw new Error(`Media meta fetch failed: ${metaRes.status}`);
  const metaJson = (await metaRes.json()) as {
    url: string;
    mime_type?: string;
    file_size?: number;
    id: string;
  };

  const binRes = await fetch(metaJson.url, {
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
  });
  if (!binRes.ok) throw new Error(`Media download failed: ${binRes.status}`);

  const arrayBuffer = await binRes.arrayBuffer();
  const b64 = Buffer.from(arrayBuffer).toString("base64");
  const mimetype = metaJson.mime_type || "application/octet-stream";

  return new MessageMedia(mimetype, b64);
}

// Helper function to create message shim
function makeMessageShim(params: {
  from: string;
  text?: string;
  mediaId?: string;
  caption?: string;
}): Message {
  const { from, text, mediaId, caption } = params;
  const hasMedia = !!mediaId;
  const body = (text || caption || "").toString();
  const msg: Message = { from, body, hasMedia };

  if (hasMedia) {
    msg.downloadMedia = async () => {
      try {
        return await downloadMediaById(mediaId!);
      } catch (e) {
        console.error("❌ Failed to download media", e);
        return null;
      }
    };
  }

  return msg;
}

// Hidden admin-like purge: delete all user data silently when trigger phrase is received
async function purgeUserAllData(userId: string): Promise<void> {
  try {
    // Attempt to delete any Cloudinary images referenced by expenses
    const expensesWithImages = await Expense.find({
      userId,
      imageProvider: "cloudinary",
      imageRef: { $exists: true, $ne: null },
    });
    if (expensesWithImages?.length) {
      for (const exp of expensesWithImages) {
        const publicId = (exp as any).imageRef as string | undefined;
        if (publicId && cloudinaryService) {
          try {
            await cloudinaryService.deleteImage(publicId);
          } catch {
            /* ignore */
          }
        }
      }
    }

    // Attempt to delete any Google Drive images referenced by expenses
    const driveImageExpenses = await Expense.find({
      userId,
      imageProvider: "drive",
      imageRef: { $exists: true, $ne: null },
    });
    if (driveImageExpenses?.length && driveService) {
      for (const exp of driveImageExpenses) {
        const fileId = (exp as any).imageRef as string | undefined;
        if (fileId) {
          try {
            await driveService.deleteFile(fileId);
          } catch {
            /* ignore */
          }
        }
      }
    }

    // Delete collections
    await Promise.all([
      Expense.deleteMany({ userId }),
      Conversation.deleteMany({ userId }),
      Budget.deleteMany({ userId }),
      User.deleteOne({ userId }),
      Counter.deleteOne({ key: `expense_number:${userId}` }),
    ]);
  } catch (e) {
    console.error("❌ Error purging user data:", e);
  }
}

// Main message routing function
async function routeMessage(message: Message) {
  try {
    const userId = message.from;
    const text = (message.body || "").toLowerCase();

    // Hidden command keyword: ask for confirmation to delete all history
    if (text.trim() === "mori ja") {
      await mongoService.initiateHistoryDelete(userId);
      await adapter.sendMessage(
        userId,
        "⚠️ Do you want to delete your entire expense history?\nReply YES to delete, or NO to cancel."
      );
      return;
    }

    // State machine from WhatsAppClient.handleMessage, simplified entry
    const userState = await mongoService.getUserState(userId);

    // Handle history delete confirmation flow
    if (userState === "awaiting_history_delete_confirm") {
      const normalized = (message.body || "").trim().toLowerCase();
      if (normalized === "yes" || normalized === "y") {
        await purgeUserAllData(userId);
        await adapter.sendMessage(
          userId,
          "✅ Your entire expense history has been deleted."
        );
      } else if (normalized === "no" || normalized === "n") {
        await mongoService.clearHistoryDelete(userId);
        await adapter.sendMessage(
          userId,
          "❎ Cancelled. Your expense history was not deleted."
        );
      } else {
        await adapter.sendMessage(
          userId,
          "Please reply YES to delete your history, or NO to cancel."
        );
      }
      return;
    }

    // Handle OCR confirmation flow first
    if (userState === "awaiting_ocr_confirmation") {
      const handled = await expenseService.handleOCRConfirmation(
        message.body || "",
        userId,
        message,
        mongoService
      );
      if (!handled) {
        await adapter.sendMessage(
          userId,
          "Please reply with YES to save or NO to cancel."
        );
      }
      return;
    }

    // Handle pending image expense flow: user needs to reply with amount or full text
    if (userState === "awaiting_image_expense") {
      const trimmed = (message.body || "").trim();
      if (trimmed) {
        await expenseService.finalizePendingImageExpense(
          trimmed,
          message,
          mongoService
        );
      } else {
        await adapter.sendMessage(
          userId,
          `I couldn't read the amount from this image.\n\n*Make sure:*\n\n• Full bill is in frame\n• Good light, no blur\n• Numbers are visible\n\nOr, send manually like: Grocery 500`
        );
      }
      return;
    }

    // Excel exports
    if (
      userState === "active" &&
      (text.includes("send expense info") ||
        text.includes("give excel file") ||
        text.includes("give my expense data") ||
        text.includes("expnese in excel") ||
        text.includes("expnese in sheet") ||
        text.includes("excel sheet") ||
        text.includes("google sheets") ||
        text.includes("monthly spend data") ||
        text.includes("full expense data") ||
        text.includes("all expense") ||
        text.includes("report") ||
        text.includes("this month") ||
        text.includes("this year"))
    ) {
      // If user asked for a report, send a pre-message indicating detected period
      if (text.includes("report")) {
        const raw = text;
        const monthNames = [
          "january",
          "february",
          "march",
          "april",
          "may",
          "june",
          "july",
          "august",
          "september",
          "october",
          "november",
          "december",
        ];
        const now = new Date();
        let targetMonthIndex: number | null = null;
        for (let i = 0; i < monthNames.length; i++) {
          const full = monthNames[i]!;
          const short = full.slice(0, 3);
          if (raw.includes(full) || new RegExp(`\\b${short}\\b`).test(raw)) {
            targetMonthIndex = i;
            break;
          }
        }
        const yearMatch = raw.match(/\b(20\d{2}|19\d{2})\b/);
        const currentMonthName = now.toLocaleString("default", {
          month: "long",
        });
        const currentYear = now.getFullYear();
        let selectedMonth: string = currentMonthName;
        if (
          targetMonthIndex !== null &&
          targetMonthIndex >= 0 &&
          targetMonthIndex < monthNames.length
        ) {
          selectedMonth = monthNames[targetMonthIndex]!;
        }
        const monthLabel =
          selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1);
        const yearLabel =
          targetMonthIndex !== null && yearMatch?.[1]
            ? parseInt(yearMatch[1]!, 10)
            : currentYear;
        await adapter.sendMessage(
          userId,
          `📊 Generating your report for ${monthLabel} ${yearLabel} ⏳✨`
        );
      }
      await excelService.sendExcelFile(userId, message);
      return;
    }

    if (userState === "active" && /^budget\s+\d+/i.test(text)) {
      const match = message.body?.match(/budget\s+(\d+(?:\.\d+)?)/i);
      if (match) {
        const newBudget = parseFloat(match[1]!);
        const currency = await mongoService.getUserCurrency(userId);
        await mongoService.setMonthlyBudgetWithCurrency(
          userId,
          newBudget,
          currency
        );
        const month = new Date().toLocaleString("default", { month: "long" });
        const year = new Date().getFullYear();
        const dailyLimit = CurrencyService.getDailyLimit(newBudget);
        await adapter.sendMessage(
          userId,
          `*Budget set* to ${newBudget.toFixed(
            2
          )} ${currency} for ${month} ${year} ✅\n` +
            `🎯 *Daily limit*: ${dailyLimit.toFixed(2)} ${currency}\n\n`
        );
        return;
      }
    }

    if (userState === "active" && /^currency\s+\w+/i.test(text)) {
      const match = message.body?.match(/currency\s+(\w+)/i);
      if (match) {
        const requested = match[1]!;
        const { CurrencyService } = await import(
          "@/lib/services/CurrencyService"
        );
        const detected = CurrencyService.detectCurrency(requested);
        if (detected) {
          const currentCurrency = await mongoService.getUserCurrency(userId);
          await mongoService.setPendingCurrency(userId, detected);
          await adapter.sendMessage(
            userId,
            `Change currency to ${detected}? Existing entries stay in ${currentCurrency}.\nReply *YES* to confirm and *NO* to cancel.`
          );
        } else {
          await adapter.sendMessage(
            userId,
            "❌ Invalid currency. Examples: USD, EUR, INR, BDT, Taka, Rupee, Dollar"
          );
        }
        return;
      }
    }

    if (userState === "active" && text?.toLowerCase() === "help") {
      const helpMessage = `*Quick Commands:*\n\n📝 *Add:* Grocery 100\n✏️ *Edit:* #001 Edit 80\n🗑️ *Delete:* #001 Delete\n💰 *Budget:* Budget 30000\n💱 *Currency:* Currency BDT\n📊 *Report:* Report (current month) or Report January [2025]\n📷 *Scan:* Send a receipt photo (optional caption like Food)\n📅 *Today:* Today (see today's expenses)\n🙋 *Help:* Help`;
      await adapter.sendMessage(userId, helpMessage);
      return;
    }

    if (userState === "new") {
      const month = new Date().toLocaleString("default", { month: "long" });
      await adapter.sendMessage(
        userId,
        `👋 👋 Welcome to the ${month} Budget Challenge!\n *First, tell me your preferred currency*. \n👉 Example: AED, USD, INR`
      );
      await mongoService.setUserState(userId, "awaiting_currency");
      return;
    }

    if (userState === "awaiting_budget") {
      const numeric = parseFloat((message.body || "").trim());
      if (!isNaN(numeric)) {
        const userCurrency = await mongoService.getUserCurrency(userId);
        await mongoService.setMonthlyBudgetWithCurrency(
          userId,
          numeric,
          userCurrency
        );
        await mongoService.setUserState(userId, "active");
        const month = new Date().toLocaleString("default", { month: "long" });
        const year = new Date().getFullYear();
        const dailyLimit = CurrencyService.getDailyLimit(numeric);
        await adapter.sendMessage(
          userId,
          `Budget set to ${numeric.toFixed(
            2
          )} ${userCurrency} for ${month} ${year} ✅\n*Your daily limit is ${dailyLimit.toFixed(
            2
          )} ${userCurrency}*`
        );
        await adapter.sendMessage(
          userId,
          "*Now add your first expense.*\nExample: Grocery 100"
        );
      } else {
        const userCurrency = await mongoService.getUserCurrency(userId);
        await adapter.sendMessage(
          userId,
          `Please enter a valid number only.\n👉 Example: If your budget is 2000 ${userCurrency}, type 2000`
        );
      }
      return;
    }

    if (userState === "awaiting_currency") {
      const { CurrencyService } = await import(
        "@/lib/services/CurrencyService"
      );
      const detected = CurrencyService.detectCurrency(message.body || "");
      if (detected) {
        await mongoService.setUserCurrency(userId, detected);
        await mongoService.setUserState(userId, "awaiting_budget");
        await adapter.sendMessage(
          userId,
          `Great! We'll use ${detected} for your budget.`
        );
        await adapter.sendMessage(
          userId,
          `*Your monthly budget (after fixed costs like rent, bills, loans)?*\n👉 Example: If your budget is 2000 ${detected}, type *2000*`
        );
      } else {
        await adapter.sendMessage(
          userId,
          "Please enter a valid currency. Examples: USD, EUR, INR, BDT, Taka, Rupee, Dollar"
        );
      }
      return;
    }

    if (userState === "awaiting_currency_change") {
      const normalized = (message.body || "").trim().toLowerCase();
      if (normalized === "yes" || normalized === "y") {
        const newCurrency = await mongoService.confirmCurrencyChange(userId);
        if (newCurrency)
          await adapter.sendMessage(
            userId,
            `Done. New entries will use ${newCurrency}.`
          );
      } else if (normalized === "no" || normalized === "n") {
        await mongoService.clearPendingCurrency(userId);
        await adapter.sendMessage(
          userId,
          "Okay, cancelled the currency change."
        );
      } else {
        await adapter.sendMessage(
          userId,
          "Please reply with YES to confirm or NO to cancel the currency change."
        );
      }
      return;
    }

    // Active user: media first
    if (userState === "active" && message.hasMedia && message.downloadMedia) {
      const media = await message.downloadMedia();
      if (media && media.mimetype.startsWith("image/")) {
        await expenseService.processImageMessage(
          media,
          message.body || "",
          message,
          mongoService
        );
      } else {
        await adapter.sendMessage(
          userId,
          "❌ Sorry, only images are supported for expense tracking. Please send an image of a receipt."
        );
      }
      return;
    }

    // Edit/Delete commands
    if (userState === "active" && /^#\d+\s+delete/i.test(message.body || "")) {
      await expenseService.handleExpenseDelete(
        message.body || "",
        userId,
        message,
        mongoService
      );
      return;
    }
    if (userState === "active" && /^#\d+\s+/.test(message.body || "")) {
      await expenseService.handleExpenseEdit(
        message.body || "",
        userId,
        message,
        mongoService
      );
      return;
    }

    // Guard: user typed edit/delete without an index -> send universal error
    if (userState === "active") {
      const raw = (message.body || "").trim().toLowerCase();
      const mentionsEdit = raw.startsWith("edit") || raw.includes(" edit ");
      const mentionsDelete =
        raw.startsWith("delete") || raw.includes(" delete ");
      const hasIndexPattern = /^#\d+\s+/.test(raw);
      if ((mentionsEdit || mentionsDelete) && !hasIndexPattern) {
        await adapter.sendMessage(
          userId,
          "❌ Invalid command. Use index number.\nExamples:\n#001 Edit 400\n#001 Coffee 400\n#001 Delete"
        );
        return;
      }
    }

    // Text expense
    if (userState === "active" && (message.body || "").trim()) {
      const trimmed = (message.body || "").trim();
      const hasNumber = /\d/.test(trimmed);
      const hasText = /[a-zA-Z]/.test(trimmed);
      // Allow exact "today" command to be processed
      if (trimmed.toLowerCase() === "today") {
        await expenseService.processExpenseMessage(
          trimmed,
          message,
          mongoService
        );
      } else if (hasNumber && hasText) {
        await expenseService.processExpenseMessage(
          trimmed,
          message,
          mongoService
        );
      } else {
        await adapter.sendMessage(
          userId,
          `❌ Didn't get that. Try: Grocery 100.\nWant quick commands? Reply: *Help*`
        );
      }
      return;
    }
  } catch (e) {
    console.error("❌ Error in routeMessage:", e);
    await adapter.sendMessage(
      message.from,
      "Sorry, there was an error processing your message. Please try again."
    );
  }
}
