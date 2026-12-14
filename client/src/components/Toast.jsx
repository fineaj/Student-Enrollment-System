
import { useEffect } from 'react';

const Toast = ({ notification, onClose }) => {

    useEffect(() => {
        if (!notification) return;

        const timer = setTimeout(() => {
            onClose();
        }, 3500);

        return () => clearTimeout(timer);
    }, [notification, onClose]);

    if (!notification) return null;

    const isSuccess = notification.type === 'success';

    return (
        <div
            className={`toast-notification ${isSuccess ? 'toast-success' : 'toast-error'}`}
            role="status"
            aria-live="polite"
        >
            <span className="toast-icon">
                {isSuccess ? '✓' : '!'}
            </span>

            <div className="toast-content">
                <strong>
                    {isSuccess ? 'Success' : 'Something went wrong'}
                </strong>

                <p>{notification.message}</p>
            </div>

            <button
                type="button"
                className="toast-close"
                onClick={onClose}
                aria-label="Close notification"
            >
                ×
            </button>
        </div>
    );
};

export default Toast;
