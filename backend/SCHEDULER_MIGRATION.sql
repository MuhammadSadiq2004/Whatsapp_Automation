-- ============================================
-- PART 1: ADD MODULE_TYPE TO USERS TABLE
-- ============================================

-- Add module_type column to users table
ALTER TABLE users 
ADD COLUMN module_type VARCHAR(20) NOT NULL DEFAULT 'chatbot';

-- Add constraint to allow only valid values
ALTER TABLE users 
ADD CONSTRAINT check_module_type 
CHECK (module_type IN ('chatbot', 'scheduler'));

-- Create index for faster filtering
CREATE INDEX idx_users_module_type ON users(module_type);


-- ============================================
-- PART 3: CREATE SCHEDULES TABLE
-- ============================================

-- Create schedule table for scheduled messages
CREATE TABLE schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_email VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    attachment_url TEXT NULL,
    send_time TIMESTAMP WITH TIME ZONE NOT NULL,
    send_to_type VARCHAR(20) NOT NULL,
    send_to_jid VARCHAR(100) NOT NULL,
    send_to_name VARCHAR(255) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Foreign key to users table
    CONSTRAINT fk_user_email 
        FOREIGN KEY (user_email) 
        REFERENCES users(email) 
        ON DELETE CASCADE,
    
    -- Constraints
    CONSTRAINT check_send_to_type 
        CHECK (send_to_type IN ('group', 'individual')),
    CONSTRAINT check_status 
        CHECK (status IN ('pending', 'sent', 'failed'))
);

-- Indexes for better performance
CREATE INDEX idx_schedules_user_email ON schedules(user_email);
CREATE INDEX idx_schedules_send_time ON schedules(send_time);
CREATE INDEX idx_schedules_status ON schedules(status);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_schedules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_schedules_updated_at
    BEFORE UPDATE ON schedules
    FOR EACH ROW
    EXECUTE FUNCTION update_schedules_updated_at();


-- ============================================
-- SAMPLE DATA FOR TESTING
-- ============================================

-- Note: Run this AFTER you have users in the system
-- Replace email addresses with actual user emails from your users table

-- Sample schedules (uncomment and modify email to test)
/*
INSERT INTO schedules (user_email, message, attachment_url, send_time, send_to_type, send_to_jid, send_to_name)
VALUES 
    ('your_email@example.com', 'Hello! New products available this week.', 'https://example.com/promo.jpg', '2024-12-15 09:00:00+00', 'group', '120363123456789012@g.us', 'Sales Team'),
    ('your_email@example.com', 'Your appointment is tomorrow at 3 PM.', NULL, '2024-12-14 18:00:00+00', 'individual', '923001234567@s.whatsapp.net', 'Customer Ali'),
    ('your_email@example.com', 'Weekend sale starts now! 50% off all items.', 'https://example.com/sale.pdf', '2024-12-16 10:00:00+00', 'group', '120363987654321098@g.us', 'VIP Customers');
*/
