# A5
## Authors
Names: Kent Kawashima

Emails: kykawash@uci.edu

Note: the README template uses the word "app" to mean the "website" OR "mobile app" you build for this project.

## Project Basics
1. What framework(s) did you use?

- Angular
- RxJS (for card database API calling)
- Node/Express
- MongoDB (if this counts)

2. How can we run your app? Let us know any packages that need to be installed, what folder to start in, and either what file to open or what command(s) to run.

- note that I have the webapp deployed at: https://mtgdeckrate.vercel.app/

If you really want to build locally: 
    - Node.js 22.9 or newer

    Terminal 1: Server 
    - cd server
    - [put attached .env file from canvas submission into server/ folder, might need to rename to .env]
    - npm install (in server/ folder) 
    - npm start (start server)

    Terminal 2: Frontend
    - npm install (in project root)
    - npm start (in root to start frontend)

3. How long, in hours, did it take you to complete this assignment?

- about 6, even though I left pretty much all coding to claude, UI/UX design and ensuring the actual algorithm for power assessment were accurate to my vision was a big deal for me. 

4. What online resources did you consult when completing this assignment? List specific URLs, and cite example queries given to any AI tools.

- Claude code
    - prompt example I used just now: my current configuration overrates silly combo decks and      underrates solid normal gameplans right now, how should I approach a fix? 
- Angular setup guide + docs: https://v17.angular.io/guide/setup-local
- Scryfall API docs: https://scryfall.com/docs/api
- EDH Salt Score: https://edhrec.com/top/salt
- MongoDB Atlas: https://www.mongodb.com/products/platform/atlas-database/getting-started


5. What classmates or other individuals did you consult as part of this assignment? What did you discuss?

For implementation, I didn't consult anyone, as this has been an idea I've wanted to flesh out on my own for a long time, this final just gave me a real reason to finally pursue it! 

I plan to share this webapp with my friends who also play mtg, and have already added functionality for users to add their own decks to the database I have

## Requirements
### Overall
6. How many assignment points do you believe you completed (replace the *'s with your numbers)?

11/10
- 1/1 Styling
- 1/1 Re-used Component
- 1/1 Multiple pages
- 2/2 Interactivity
- 3/3 Advanced feature
- 2/2 Use of design/ accessibility principle (1 base + 1 bonus)
- 3/2 Overall compelling submission (1 base + 1 bonus)

### Part 1: Styling
7. In a couple of sentences, describe what **styling** you applied to your app to differentiate it from your framework's default components. Make sure to point out your colors, font, and other CSS property.

The predominant theme is a card-based design with brown accent, while simple, I feel like not trying to do too much is important for an app that seeks to be as understandable as possible for new users. 

### Part 2: Basic features
In a couple of sentences each, describe your app's ...

8. re-usable components.

- card list: The deck's card list, able to be dropped into other pages 
- navbar: On each page naturally, houses links to the various pages
- power-meter: The power score, used both in insights and for quick viewing on the deck page

- these are the most important of the components, there are naturally more such as the footer, deck cards, card forms, etc. That persist across multiple pages/are reused with each deck creation but I've ommitted them for brevity. 

9. pages.

- Import: Where you can paste an existing decklist (in the commander magic the gathering format) to be parsed and evaluated 
- Decks: Where you can browse existing example decks or decks that I/others have uploaded. Covers a range of strategies and powerlevels to show where my algorithm is more or less accurate
- Insights: The redirect after browsing an existing/importing a deck, gives the power breakdown and rationale given multiple different fields of the deck, such as total cmc, presence of free spells, etc.
- Help: Gives my rationale and thoughts on the difficulties/constraints I'm aware of in designing a tool for power assessment

10. interactive feature(s).

- Because the app has basic CRUD functionality (given connection to the database), user input is able to be saved, modified, or even removed without much effort. The caveat is that without a login system, every user has the same permissions. For the scope of a small project with carefully selected users only, this is fine, but obviously every user being able to alter/delete every other user's uploaded listings would be problematic. 

### Part 3: Advanced feature
11. What advanced feature did your app implement? In **about a paragraph**, describe the feature, making sure to justify how it meaningfully impacts the user experience.

- The singular most important feature, deck powerlevel assessment, is only possible after importing the entire decklist from a large free magic: the gathering database called Scryfall. Used in conjunction with a website more specific to the format (commander/edh) that I want to build the application for, I can design with a much greater degree of specificity and ease of use in mind than if I were to try and infer power from user-inputted fields.   

### Part 4: Design & accessibility
12. In about a paragraph, describe the design or accessibility principle that your app demonstrates, making sure to justify both **WHY that principle mattered** to prioritize for your app specifically, and HOW that principle is demonstrated in your app's functionality.

- In addition to making up the majority of the calculation basis, the scryfall API additionally provides my webapp with the card images, which are used to 
