require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.6thwqan.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();

    const eventCollection = client.db('eventDB').collection('events');
    const joinedEventsCollection = client.db('eventDB').collection('joinedEvents');

    // Get all events
    app.get('/events', async (req, res) => {
      const events = await eventCollection.find().toArray();
      res.send(events);
    });

    // Get single event by ID
    app.get('/events/:id', async (req, res) => {
      const { id } = req.params;
      if (!ObjectId.isValid(id)) {
        return res.status(400).send({ message: "Invalid event ID" });
      }
      const event = await eventCollection.findOne({ _id: new ObjectId(id) });
      if (!event) return res.status(404).send({ message: "Event not found" });
      res.send(event);
    });

    // Create new event
    app.post('/events', async (req, res) => {
      const event = req.body;

      if (!event.title || !event.description || !event.eventType || !event.thumbnail || !event.location || !event.date || !event.creatorEmail) {
        return res.status(400).send({ message: "Missing required fields" });
      }

      const eventDate = new Date(event.date);
      const today = new Date();
      if (eventDate <= today) {
        return res.status(400).send({ message: "Event date must be in the future" });
      }

      const result = await eventCollection.insertOne(event);
      res.status(201).send({ insertedId: result.insertedId });
    });

    // Join event
    app.post('/joined-events', async (req, res) => {
      const { eventId, userEmail } = req.body;

      if (!eventId || !userEmail) {
        return res.status(400).send({ message: "Missing eventId or userEmail" });
      }

      if (!ObjectId.isValid(eventId)) {
        return res.status(400).send({ message: "Invalid eventId" });
      }

      const eventObjectId = new ObjectId(eventId);

      // Check if user already joined this event
      const exists = await joinedEventsCollection.findOne({ eventId: eventObjectId, userEmail });
      if (exists) {
        return res.status(409).send({ message: "Already joined this event" });
      }

      const joinData = {
        eventId: eventObjectId,
        userEmail,
        joinedAt: new Date()
      };

      const result = await joinedEventsCollection.insertOne(joinData);
      res.status(201).send({ insertedId: result.insertedId });
    });

    // Get joined events by user email with event details sorted by event date
    app.get('/joined-events/:userEmail', async (req, res) => {
      const userEmail = req.params.userEmail;
      if (!userEmail) {
        return res.status(400).send({ message: 'User email is required' });
      }

      const joinedEvents = await joinedEventsCollection.find({ userEmail }).toArray();

      const eventIds = joinedEvents.map(j => j.eventId);

      const events = await eventCollection.find({ _id: { $in: eventIds } }).toArray();

      // Sort by event date ascending
      events.sort((a, b) => new Date(a.date) - new Date(b.date));

      res.send(events);
    });

    console.log("✅ MongoDB Connected Successfully");
  } catch (error) {
    console.error(error);
  }
}
run().catch(console.dir);

app.get('/', (req, res) => {
  res.send('Event server is running');
});

app.listen(port, () => {
  console.log(`Event server is running on port ${port}`);
});
