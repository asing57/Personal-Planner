import { Component } from '@angular/core';

@Component({
  selector: 'app-privacy',
  template: `
    <article class="prose mx-auto px-4 py-8 sm:px-6 lg:py-14">
      <h1>Privacy</h1>
      <p class="mt-4 rounded-2xl bg-firozi-wash px-5 py-3 font-semibold">
        Draft, needs lawyer review.
      </p>
      <p class="mt-4">
        This page says what Planora keeps about you, why, and what you can do about it.
      </p>

      <h2>What we keep, and why</h2>
      <ul>
        <li>
          Your name, email address and the profile picture link that Google sends: to sign you in.
          We do not use the picture.
        </li>
        <li>
          Your pay, bills, expenses and savings: to work out what is safe to spend. You type these
          in. We never connect to your bank.
        </li>
        <li>
          What you own, if you write it down: names, values, dates, money in and out, and your
          four-bucket plan. It is there to show you totals and remind you of dates. Never write a
          full account number. The last four digits are enough.
        </li>
        <li>Your tasks, events, habits and goals: to show your day and your week.</li>
        <li>Your journal line and mood, if you write them: so you can look back.</li>
        <li>
          Water, steps, sleep and workouts, if you note them: to show your week. You type these in.
          We do not connect to a watch or a health app.
        </li>
        <li>
          Your meals, shopping list, chores, renewals, notes and library: to keep your daily life in
          one place. Please do not write passwords in notes.
        </li>
        <li>
          Your usual day, if you write it down: when you wake, sleep, work, exercise and eat. It is
          there to suggest meal times.
        </li>
        <li>
          What you eat and the foods you avoid, if you choose them: to show food ideas that suit
          you. An allergy is a health detail, so leave it out if you would rather not store it.
        </li>
        <li>
          The people you add: a name, who they are to you, a birthday without the year, and when you
          last spoke. It is there to remind you, and we never contact them.
        </li>
        <li>The dates on which you opened the app: to count how many people keep using it.</li>
        <li>
          If you buy a plan: which one, the amount, the dates and Razorpay’s reference numbers. Your
          card or UPI details go to Razorpay only. We never see them.
        </li>
      </ul>

      <h2>What we do not do</h2>
      <p>
        We do not sell your data, show adverts, give investment advice, or put your money, mood,
        journal, health, food choices, notes or people into logs or usage counts.
      </p>

      <h2>Who can see it</h2>
      <p>
        Other users cannot open your plan. The database checks who is asking on every read and every
        change, and everything travels encrypted. While Planora is being tested, the person who runs
        it can open saved plans in the database.
      </p>

      <h2>Who else handles it</h2>
      <ul>
        <li>Supabase stores the database, in Mumbai, and runs sign-in.</li>
        <li>Google confirms who you are when you sign in.</li>
        <li>Netlify delivers the app to your browser, and shows its badge on the page.</li>
        <li>Razorpay handles payments, if you buy a plan.</li>
      </ul>

      <h2>On your own device</h2>
      <p>
        Your browser keeps your sign-in, the colours you chose, and a copy of your plan so that you
        can read it offline. Signing out removes the sign-in and the copy. There are no advertising
        or tracking cookies.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>See and correct everything inside the app.</li>
        <li>Download all of it in Settings.</li>
        <li>
          Withdraw your consent at any time by deleting your account in Settings. That deletes
          everything at once. Backups kept by Supabase, if any, run out on their own schedule.
        </li>
        <li>Complain to us first, and then to the Data Protection Board of India.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        Until you delete it or your account. Before launch, a lawyer must confirm how long purchase
        records have to be kept for tax.
      </p>

      <h2>Age</h2>
      <p>Planora is for people who are 18 or older.</p>

      <h2>Contact</h2>
      <p>To be added before launch: the name, address and email of the person who answers.</p>
    </article>
  `,
})
export class Privacy {}
