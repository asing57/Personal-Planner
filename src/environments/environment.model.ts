/** Public settings only. Everything here can be read by anyone who opens the app. */
export interface Environment {
  /** Empty until a Supabase project is connected. The app then runs on sample data only. */
  supabaseUrl: string;
  /** The publishable key (sb_publishable_...). Never the secret key. */
  supabaseKey: string;
  /** Shows the email and password form for test accounts. Must be false for real users. */
  testSignIn: boolean;
}
