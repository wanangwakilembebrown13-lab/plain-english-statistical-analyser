# Beginner's Guide: Deploy the Statistical Analyser on GitHub Pages

This walkthrough assumes Windows and explains each step from the downloaded ZIP to your live website. You do not need to know Git commands to follow the GitHub Desktop method.

## Before you begin

You need:

- A GitHub account.
- A Windows computer with internet access for the initial installation and deployment.
- Node.js 22.12 or later in the Node 22 line (or another Node release compatible with Vite 8). Use the 64-bit installer from the official Node.js website.
- The extracted `Plain-English-Statistical-Analyser-Complete` project folder.

**Important distinction:** GitHub stores your source code. GitHub Actions builds the application, and GitHub Pages hosts the generated static website. You do not upload `node_modules` or `dist` yourself. The workflow generates `dist` during deployment.

---

## Part A — Run and test the project on your computer first

### Step 1. Extract the ZIP

1. Find the ZIP file in your Downloads folder.
2. Right-click it and choose **Extract All…**.
3. Choose a convenient folder, for example `C:\Projects`.
4. You should have a folder named `Plain-English-Statistical-Analyser-Complete`.
5. Open the folder. You should see `index.html`, `package.json`, `vite.config.js`, `src`, `public`, `docs`, `tests` and `.github`.

Do not rename or move individual files out of their folders. The project relies on these folder paths.

### Step 2. Install Node.js

1. Open the official Node.js website and download a current Node 22 installer.
2. Run the installer and keep the standard options selected, including adding Node to PATH.
3. Finish the installation.
4. Close any open Command Prompt windows and open a new one.
5. Type:

   ```bash
   node --version
   npm --version
   ```

   Node should report at least `v22.12.0` for the Node 22 line. npm should also print a version number.

### Step 3. Open Command Prompt in the project folder

An easy method:

1. Open the extracted project folder in File Explorer.
2. Click the folder address bar.
3. Type `cmd` and press Enter.
4. Command Prompt should open with the project folder as the current directory.

Check that you are in the correct place:

```bash
 dir
```

You should see `package.json` in the list. If you do not, use `cd` to enter the correct folder.

### Step 4. Install the project packages

Run:

```bash
npm install
```

This reads `package.json` and downloads Vite, the spreadsheet readers, statistical data readers, chart library, and report-export packages into `node_modules`.

The first installation needs internet access. Do not upload `node_modules` to GitHub; `.gitignore` already excludes it.

If npm reports a network error, check your internet connection and retry. If it reports a package version error, keep the error text so it can be diagnosed; do not randomly delete dependencies.

### Step 5. Run the automated checks

Run:

```bash
npm test
```

The project includes 13 automated tests. You should see a summary with all tests passing. These are software unit tests; they do not replace validation against R, Stata, SPSS or SciPy.

### Step 6. Start the development website

Run:

```bash
npm run dev
```

Vite prints a local address, usually:

`http://127.0.0.1:5173/`

Hold `Ctrl` and click the address, or copy it into Chrome/Edge. The website is running from your own computer. The terminal must remain open while you use it.

### Step 7. Try the included sample data

1. Click **Load sample data** at the top of the page.
2. Review the data-health warnings and column profiles.
3. Open **Descriptive** and run the summary.
4. Open **Group comparison**. Choose `score` as the numeric outcome and `district` as the grouping variable. There are three groups in the sample.
5. Open **Correlation** and choose `score`, `study_hours` and `attendance`.
6. Open **Multiple regression**. Choose `score` as the outcome and at least two predictors, such as `study_hours`, `attendance` and `age`.
7. Open **Categorical association** and choose `district` and `passed`.
8. Try the PDF, Word and CSV export buttons.

These sample records are synthetic teaching data. They are not real student records and must not be cited as research findings.

### Step 8. Stop the local website

Return to the Command Prompt window and press `Ctrl+C` once.

---

## Part B — Create a GitHub repository

### Step 9. Create a new empty repository online

1. Sign in to GitHub.
2. Open `https://github.com/new`.
3. For **Repository name**, enter:

   `plain-english-statistical-analyser`

4. Select **Public** if you want a free, straightforward GitHub Pages setup.
5. Leave **Add a README file**, **Add .gitignore** and **Choose a license** unselected. The downloaded project already contains a README and `.gitignore`.
6. Click **Create repository**.
7. Keep the repository page open. Its address will look like:

   `https://github.com/YOUR-USERNAME/plain-english-statistical-analyser`

Replace `YOUR-USERNAME` with your own GitHub username when following later steps.

### Step 10. Install GitHub Desktop

1. Download and install GitHub Desktop from its official website.
2. Open it and sign in with the same GitHub account.
3. Choose **File → Clone repository…**.
4. Open the **GitHub.com** tab.
5. Select `plain-english-statistical-analyser` from the list.
6. Choose a local path, for example `C:\Projects\plain-english-statistical-analyser`.
7. Click **Clone**.

The new local clone will initially be an empty folder because the online repository was created without starter files.

### Step 11. Copy the project files into the cloned repository

1. Open the extracted `Plain-English-Statistical-Analyser-Complete` folder in a second File Explorer window.
2. Select all files and folders inside it (not just the outer folder).
3. Copy them.
4. Open the cloned `plain-english-statistical-analyser` folder created by GitHub Desktop.
5. Paste the project files into that folder.
6. Confirm that the root of this cloned repository now contains `package.json`, `index.html`, `vite.config.js`, `src`, `public`, `tests`, `docs` and `.github`.

**Check `.github`:** it contains `workflows/deploy.yml`. This file is important because GitHub Actions uses it to build and publish the website.

If File Explorer does not show all items, turn on **View → Show → Hidden items** and check again. Do not leave out the `.github` directory.

### Step 12. Commit and push the files

1. Return to GitHub Desktop.
2. It should show the new project files under **Changes**.
3. In the bottom-left **Summary** box, type:

   `Add complete statistical analyser project`

4. Click **Commit to main**.
5. Click **Push origin** near the top of GitHub Desktop.
6. Wait for the push to finish. The files should now appear on your GitHub repository website when you refresh it.

---

## Part C — Switch on GitHub Pages

### Step 13. Select GitHub Actions as the publishing source

1. Open your repository on GitHub.
2. Click **Settings**.
3. In the left sidebar, choose **Pages** (under the Code and automation section).
4. Under **Build and deployment**, find **Source**.
5. Select **GitHub Actions**.

Do not select “Deploy from a branch” for this Vite project. Vite must run a build step first, and the included workflow performs that build.

### Step 14. Check that the workflow exists

1. Return to the repository's **Code** tab.
2. Open `.github`, then `workflows`.
3. Confirm that `deploy.yml` is present.
4. Open the repository's **Actions** tab.
5. You should see a workflow named **Test and deploy to GitHub Pages**. The first workflow run begins after the `main` branch push.

The workflow performs these actions:

1. Checks out the repository.
2. Installs Node.js 22.
3. Installs packages using npm.
4. Runs `npm test`.
5. Runs `npm run build`.
6. Uploads the built `dist` folder as a Pages artifact.
7. Deploys that artifact to GitHub Pages.

### Step 15. Wait for a successful deployment and open the website

1. Open **Actions**.
2. Click the newest **Test and deploy to GitHub Pages** run.
3. Open the **build** job if you need to see installation, tests or build logs.
4. Open the **deploy** job to see the publishing result.
5. A green tick means the workflow completed. A red cross means a step failed; open that step and read its error.
6. Go to **Settings → Pages**. GitHub displays the published website link there after a successful deployment.

For the repository name used in this guide, the URL normally has this form:

`https://YOUR-USERNAME.github.io/plain-english-statistical-analyser/`

The Vite configuration detects the repository name from the GitHub Actions environment and sets the `/REPOSITORY-NAME/` base path automatically. If you use a different repository name, the base path is adapted automatically during the Actions build.

If the repository is named exactly `YOUR-USERNAME.github.io`, GitHub serves it at:

`https://YOUR-USERNAME.github.io/`

### Step 16. Test the deployed version

1. Open the Pages URL using HTTPS.
2. Refresh the website once.
3. Load the sample data and run each analysis type.
4. Test PDF, Word and data exports.
5. Open the browser developer tools (`F12`) and check the **Console** for red errors.
6. In **Application → Service Workers** (Chrome/Edge), confirm that a service worker is registered.
7. Visit the site successfully while online, then test a refresh while offline. The app shell and the files cached by the service worker should be available. The first visit and first installation need internet access.

Do not add private or real research data to the GitHub repository. Only the app source and synthetic sample data belong there.

---

## Part D — Publish later changes

Whenever you change the app:

1. Edit the files in the cloned local repository, not the original extracted copy.
2. Run `npm test`.
3. Run `npm run build` locally if possible.
4. Open GitHub Desktop.
5. Enter a clear commit summary, for example `Improve regression report output`.
6. Click **Commit to main**.
7. Click **Push origin**.
8. GitHub Actions automatically tests, rebuilds and redeploys the site.

You normally do not need to change the Pages settings again.

---

## Troubleshooting

### The deployed page is blank or scripts return 404

- Confirm that the repository name has not changed since deployment.
- Confirm the workflow ran from the `main` branch.
- Confirm `.github/workflows/deploy.yml` is in the repository (not nested inside an extra outer folder).
- Confirm `vite.config.js` is committed. It calculates the correct base path during Actions deployment.
- Wait for the latest Actions workflow to finish, then hard-refresh (`Ctrl+F5`).

### GitHub Actions says `npm ci` or lockfile errors

This workflow uses `npm install` rather than `npm ci`, so it does not require a package lock file in the ZIP. When you first install packages locally, npm will create `package-lock.json`. It is good practice to commit that file after verifying the install so later builds use a stable dependency tree. If you add it, the workflow still succeeds.

### A package cannot be downloaded

The build needs the npm registry. Check the network connection and package name/version. Do not delete packages that are imported by the source code.

### `npm test` fails

Run `npm test` in the local project folder and inspect the first failing subtest. If you have edited the statistical methods, update the reference tests only after comparing the calculation with a trusted package and documenting the change.

### The website works online but not offline

- Open the deployed site once while online.
- Wait for the service worker to install and activate.
- Refresh, then check **Application → Service Workers** and **Cache Storage** in developer tools.
- A GitHub Pages path/base error can prevent the service worker from loading; confirm the deployed URL includes the repository subpath.
- New files are cached after a successful deployment and the browser refreshes the service worker.

### I renamed the repository

Push the changed code again. The workflow reads the new GitHub repository name during the next build and recalculates Vite's base path. If deployment does not trigger, check the Actions run and Pages source again.

---

## Official references

- GitHub Docs — Configure a publishing source for GitHub Pages: <https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site>
- Vite — Deploying a static site / GitHub Pages: <https://vite.dev/guide/static-deploy.html>
- Vite — Production builds and public base paths: <https://vite.dev/guide/build.html>
- Vite PWA — Plugin and service-worker documentation: <https://github.com/vite-pwa/vite-plugin-pwa>
