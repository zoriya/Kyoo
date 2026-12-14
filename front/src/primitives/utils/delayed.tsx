import { type ReactNode, useEffect, useState } from "react";

export const Delayed = ({
	delay,
	children,
}: {
	delay: number;
	children: ReactNode;
}) => {
	const [shown, setShown] = useState(false);
	useEffect(() => {
		const timeout = setTimeout(() => setShown(true), delay);
		return () => clearTimeout(timeout);
	}, [delay]);
	return shown ? children : null;
};
