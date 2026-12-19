import { connectToMongo } from "@/lib/utils/mongodb";
import { Admin } from "@/lib/models/AdminModel";
import bcrypt from "bcryptjs";

export class AdminService {
  static async ensureDefaultAdmin(): Promise<void> {
    await connectToMongo();
    const count = await Admin.countDocuments();
    if (count > 0) return;

    const email = process.env.ADMIN_EMAIL || "";
    const password = process.env.ADMIN_PASSWORD || "";
    if (!email || !password) {
      throw new Error(
        "ADMIN_EMAIL and ADMIN_PASSWORD must be set to seed the admin account."
      );
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await Admin.create({ email, passwordHash });
  }

  static async login(email: string, password: string): Promise<string | null> {
    await connectToMongo();
    const admin = await Admin.findOne({ email });
    if (!admin) return null;
    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) return null;
    const token = crypto.randomUUID();
    admin.sessionToken = token;
    await admin.save();
    return token;
  }

  static async logout(token: string | undefined | null): Promise<void> {
    if (!token) return;
    await connectToMongo();
    await Admin.findOneAndUpdate(
      { sessionToken: token },
      { sessionToken: null }
    );
  }

  static async getBySessionToken(token: string | undefined | null) {
    if (!token) return null;
    await connectToMongo();
    return Admin.findOne({ sessionToken: token });
  }

  static async updateCredentials(params: {
    currentToken: string;
    newEmail?: string;
    newPassword?: string;
  }) {
    await connectToMongo();
    const admin = await Admin.findOne({ sessionToken: params.currentToken });
    if (!admin) throw new Error("Unauthorized");
    if (params.newEmail) admin.email = params.newEmail;
    if (params.newPassword)
      admin.passwordHash = await bcrypt.hash(params.newPassword, 10);
    await admin.save();
    return { email: admin.email };
  }
}
