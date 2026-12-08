const http = require("http");
const fs = require("fs");
const path = require("path");

const host = "0.0.0.0";
const port = Number(process.env.PORT || 4173);
const publicDirectory = __dirname;
const reviewsFile = path.join(publicDirectory, "reviews.json");

const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon"
};

function formatPrice(amount) {
    return `₦${Number(amount).toLocaleString("en-NG")}`;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;"
    })[character]);
}

async function sendResendEmail(order) {
    if (!process.env.RESEND_API_KEY || !process.env.RESTAURANT_EMAIL) return;

    const items = order.items.map(item =>
        `<tr><td>${escapeHtml(item.quantity)} × ${escapeHtml(item.name)}</td><td>${formatPrice(item.price * item.quantity)}</td></tr>`
    ).join("");

    await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: process.env.EMAIL_FROM || "DineWithWealth <orders@resend.dev>",
            to: [process.env.RESTAURANT_EMAIL],
            reply_to: order.customer.email || undefined,
            subject: `New DineWithWealth order - ${order.customer.name}`,
            html: `
                <h2>New website order</h2>
                <p><strong>Customer:</strong> ${escapeHtml(order.customer.name)}</p>
                <p><strong>Phone:</strong> ${escapeHtml(order.customer.phone)}</p>
                <p><strong>Email:</strong> ${escapeHtml(order.customer.email || "Not provided")}</p>
                <p><strong>Delivery address:</strong> ${escapeHtml(order.customer.address)}</p>
                <table><tbody>${items}</tbody></table>
                <p><strong>Estimated total:</strong> ${formatPrice(order.total)}</p>
            `
        })
    });
}

async function sendTwilioSms(order) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;
    const restaurantPhone = process.env.RESTAURANT_SMS_NUMBER;

    if (!accountSid || !authToken || !from || !restaurantPhone) return;

    const itemSummary = order.items.map(item => `${item.quantity}× ${item.name}`).join(", ");
    const message = `New order: ${order.customer.name}, ${order.customer.phone}. ${itemSummary}. Total ${formatPrice(order.total)}. Address: ${order.customer.address}`;

    const body = new URLSearchParams({
        From: from,
        To: restaurantPhone,
        Body: message
    });

    await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
        method: "POST",
        headers: {
            Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body
    });
}

async function handleOrder(req, res) {
    let body = "";

    req.on("data", chunk => {
        body += chunk;
        if (body.length > 100000) req.destroy();
    });

    req.on("end", async () => {
        try {
            const order = JSON.parse(body);

            if (!order.customer?.name || !order.customer?.phone || !order.customer?.address || !Array.isArray(order.items) || order.items.length === 0) {
                res.writeHead(400, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ error: "Invalid order" }));
                return;
            }

            await Promise.allSettled([
                sendResendEmail(order),
                sendTwilioSms(order)
            ]);

            res.writeHead(202, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ accepted: true }));
        } catch {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Invalid request" }));
        }
    });
}

function readReviews() {
    try {
        return JSON.parse(fs.readFileSync(reviewsFile, "utf8"));
    } catch {
        return [];
    }
}

function writeReviews(reviews) {
    fs.writeFileSync(reviewsFile, JSON.stringify(reviews, null, 2));
}

async function handleReview(req, res) {
    let body = "";

    req.on("data", chunk => {
        body += chunk;
        if (body.length > 10000) req.destroy();
    });

    req.on("end", () => {
        try {
            const review = JSON.parse(body);
            const name = String(review.name || "").trim();
            const comment = String(review.comment || "").trim();
            const rating = Number(review.rating);

            if (name.length < 2 || name.length > 60 || comment.length < 5 || comment.length > 500 || !Number.isInteger(rating) || rating < 1 || rating > 5) {
                res.writeHead(400, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ error: "Invalid review" }));
                return;
            }

            const reviews = readReviews();
            reviews.unshift({
                name,
                rating,
                comment,
                date: new Date().toISOString()
            });
            writeReviews(reviews.slice(0, 100));

            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ accepted: true }));
        } catch {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Invalid request" }));
        }
    });
}

const server = http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/api/reviews") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(readReviews()));
        return;
    }

    if (req.method === "POST" && req.url === "/api/reviews") {
        handleReview(req, res);
        return;
    }

    if (req.method === "POST" && req.url === "/api/orders") {
        handleOrder(req, res);
        return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405);
        res.end("Method not allowed");
        return;
    }

    const requestPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const filePath = path.join(publicDirectory, path.normalize(requestPath).replace(/^[/\\]+/, ""));

    if (!filePath.startsWith(publicDirectory)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            res.writeHead(error.code === "ENOENT" ? 404 : 500);
            res.end(error.code === "ENOENT" ? "Not found" : "Server error");
            return;
        }

        const extension = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": mimeTypes[extension] || "application/octet-stream" });
        res.end(req.method === "HEAD" ? undefined : content);
    });
});

server.listen(port, host, () => {
    console.log(`DineWithWealth server running at http://localhost:${port}`);
});
