package com.compweb.support_portal.chat;

import com.compweb.support_portal.ticket.ComplaintType;
import com.compweb.support_portal.ticket.Priority;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Something the website shows under the assistant's reply. These are the only two things the
 * assistant can do, and both happen in the customer's own browser: the status check calls the
 * same public endpoint as the status page, and a draft only fills in the request form, which
 * the customer reviews and sends. The assistant never sees a ticket or creates one.
 */
public sealed interface ChatAction {

    Map<String, Object> toJson();

    record StatusCheck() implements ChatAction {
        @Override
        public Map<String, Object> toJson() {
            return Map.of("type", "status_check");
        }
    }

    record RequestDraft(String subject, String description, ComplaintType complaintType, Priority priority)
            implements ChatAction {
        @Override
        public Map<String, Object> toJson() {
            Map<String, Object> json = new LinkedHashMap<>();
            json.put("type", "request_draft");
            json.put("subject", subject);
            json.put("description", description);
            json.put("complaintType", complaintType.name());
            json.put("priority", priority.name());
            return json;
        }
    }
}
