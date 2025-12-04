require("dotenv").config();
const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionsBitField
} = require("discord.js");

const { createTranscript } = require("discord-html-transcripts"); // ✔️ תיקון

// יצירת הקליינט
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent
    ]
});

// כשהבוט עולה
client.once("ready", () => {
    console.log(`Bot is online as ${client.user.tag}`);
});

// ─────────────────────────────
// שליחת הפאנל
// ─────────────────────────────
client.on("ready", async () => {
    const channel = await client.channels.fetch(process.env.CHANNEL_ID);
    if (!channel) return;

    const embed = new EmbedBuilder()
        .setTitle("🔥 Steal City — פתיחת טיקט")
        .setDescription("בחר את סוג הטיקט הרצוי:")
        .setColor("#d99a6c")
        .setImage("https://cdn.discordapp.com/attachments/1442937447733395596/1446267231708123166/QVCVIqM.png")
        .setFooter({ text: "Steal City | Crime Server" });

    const menu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId("open_ticket")
            .setPlaceholder("בחר סוג טיקט…")
            .addOptions([
                { label: "תלונה על שחקן", value: "player_report", emoji: "🧑‍⚖️" },
                { label: "תלונה על הרחקה מפשע", value: "crime_ban", emoji: "🚫" },
                { label: "שאלה", value: "question", emoji: "❓" }
            ])
    );

    await channel.send({ embeds: [embed], components: [menu] });
});

// ─────────────────────────────
// פתיחת טיקט
// ─────────────────────────────
client.on("interactionCreate", async interaction => {
    if (!interaction.isStringSelectMenu()) return;

    if (interaction.customId === "open_ticket") {
        const category = interaction.guild.channels.cache.get(process.env.CATEGORY_ID);
        if (!category) return interaction.reply({ content: "Category not found!", ephemeral: true });

        const type = interaction.values[0];
        let ticketName = "";
        let ticketTitle = "";

        if (type === "player_report") {
            ticketName = `report-${interaction.user.username}`;
            ticketTitle = "🧑‍⚖️ תלונה על שחקן";
        }
        if (type === "crime_ban") {
            ticketName = `crimeban-${interaction.user.username}`;
            ticketTitle = "🚫 תלונה על הרחקה מפשע";
        }
        if (type === "question") {
            ticketName = `question-${interaction.user.username}`;
            ticketTitle = "❓ שאלה";
        }

        const ticket = await interaction.guild.channels.create({
            name: ticketName,
            type: 0,
            parent: category.id,
            permissionOverwrites: [
                { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                {
                    id: interaction.user.id,
                    allow: [
                        PermissionsBitField.Flags.ViewChannel,
                        PermissionsBitField.Flags.SendMessages,
                        PermissionsBitField.Flags.ReadMessageHistory
                    ]
                }
            ]
        });

        const embed = new EmbedBuilder()
            .setTitle(ticketTitle)
            .setDescription("פרט כאן את הבעיה שלך וצוות יטפל בכך ✦")
            .setColor("#d99a6c");

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("claim_ticket").setLabel("Claim").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId("add_member").setLabel("Add Member").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId("close_ticket").setLabel("Close Ticket").setStyle(ButtonStyle.Danger)
        );

        await ticket.send({
            content: `<@${interaction.user.id}>`,
            embeds: [embed],
            components: [buttons]
        });

        return interaction.reply({ content: `הטיקט שלך נפתח: <#${ticket.id}>`, ephemeral: true });
    }
});

// ─────────────────────────────
// Claim, Add Member, Close + Transcript
// ─────────────────────────────
client.on("interactionCreate", async interaction => {

    // CLAIM
    if (interaction.isButton() && interaction.customId === "claim_ticket") {
        return interaction.reply({
            content: `הטיקט נלקח על ידי <@${interaction.user.id}>`,
            ephemeral: false
        });
    }

    // ADD MEMBER
    if (interaction.isButton() && interaction.customId === "add_member") {
        const modal = {
            title: "הוסף משתמש",
            custom_id: "add_member_modal",
            components: [
                {
                    type: 1,
                    components: [{
                        type: 4,
                        custom_id: "user_id",
                        label: "ID של משתמש",
                        style: 1,
                        required: true
                    }]
                }
            ]
        };
        return interaction.showModal(modal);
    }

    // Modal Submit
    if (interaction.isModalSubmit() && interaction.customId === "add_member_modal") {
        const userId = interaction.fields.getTextInputValue("user_id");
        await interaction.channel.permissionOverwrites.edit(userId, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true
        });

        return interaction.reply({ content: `המשתמש נוסף לטיקט`, ephemeral: false });
    }

    // CLOSE TICKET
    if (interaction.isButton() && interaction.customId === "close_ticket") {

        await interaction.reply({ content: "🔒 הטיקט נסגר. מייצר טרנסקריפט...", ephemeral: true });

        const logsChannel = interaction.guild.channels.cache.get(process.env.LOGS_CHANNEL_ID);
        const transcriptsChannel = interaction.guild.channels.cache.get(process.env.TRANSCRIPTS_CHANNEL_ID);

        // ✔️ יצירת טרנסקריפט (תיקון)
        const attachment = await createTranscript(interaction.channel, {
            limit: -1,
            fileName: `ticket-${interaction.channel.id}.html`,
            saveImages: true
        });

        // ✔️ לשלוח לערוץ טרנסקריפטים
        if (transcriptsChannel) {
            transcriptsChannel.send({
                content: `📄 טרנסקריפט של הטיקט <#${interaction.channel.id}>`,
                files: [attachment]
            });
        }

        // ✔️ הודעת לוג
        if (logsChannel) {
            logsChannel.send(`🗑️ הטיקט <#${interaction.channel.id}> נסגר על ידי ${interaction.user.tag}`);
        }

        setTimeout(() => {
            interaction.channel.delete().catch(() => {});
        }, 3000);
    }
});

// ✔️ הסוגר שהיה חסר — זה מה שגרם לשגיאה!
client.login(process.env.TOKEN);
