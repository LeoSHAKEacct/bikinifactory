# Hoptowns on Google Play: the part that needs a browser

App: Hoptowns, package `com.hoptowns.app`. The texts, pictures, prices and the 19 purchases are filled in by `playstore.py`. Only the steps below need the console.

## 1. The connection
1. Google Cloud console, the project already used for Hoptowns' Google sign-in: enable **Google Play Android Developer API**.
2. IAM > Service accounts: create `hoptowns-play`, with no Cloud roles. Keys > Add key > JSON.
3. Play Console > Users and permissions > Invite new user: the service account's email. Under **App permissions** add only Hoptowns, with: view app information, manage store presence, manage orders and products (prices and in-app products), release to testing tracks. No account-wide permissions, no production release.
4. GitHub, repository secrets: save the whole JSON file as `PLAY_KEY`. Don't paste it in a chat or a commit. Delete the downloaded file afterwards.

## 2. Policy > App content
Show the answers to the owner before saving, because they are the owner's statements to Google.
- **Privacy policy:** https://hoptowns.com/privacy
- **App access:** everything works without signing in. More than 5 cities is an in-app purchase.
- **Ads:** none.
- **Content rating:** contact email contact@shakeapp.today; category "All other app types"; no violence, sex, bad language, drugs or gambling. No chat between users. People can share their own map by a link they make themselves. It doesn't share the person's current location with others. Digital purchases: yes.
- **Target audience:** 13 and over. Not made for children.
- **Data safety:** collects data: yes; encrypted in transit: yes; people can ask for deletion: yes, in the app (You > Delete my account) or by writing to contact@shakeapp.today. Not shared with third parties. All of it only when the person signs in (optional), for app functionality and account management, not for ads or tracking:
  Name, Email address, User IDs, Photos, Other user-generated content (cities, years, notes), Purchase history.
  Photo places are read on the phone only, so location is not collected.
- **Photo and video permissions:** the main purpose of the app needs broad access. Text: "Hoptowns finds the cities a person has lived in from when and where their photos were taken, over many years, and suggests the best photo for each city. This only works by reading the whole library, not a few picked photos. It happens on the phone, and only the photos the person keeps are saved."
- **Government, financial, health, news:** no to all.
- **Advertising ID:** not used.

## 3. Store settings
App category **Photography**, contact email contact@shakeapp.today, website https://hoptowns.com.

## Not yet
Don't send anything to production or to review until the owner says so.
